# Automated GitHub Actions IP Updater
# Fetches latest IP ranges from GitHub and updates the WAF IP set daily

# Lambda function to update GitHub Actions IPs
module "github_actions_ip_updater" {
  source = "github.com/wellcomecollection/terraform-aws-lambda?ref=v1.3.0"

  name        = "github-actions-ip-updater"
  description = "Automatically updates GitHub Actions IP ranges in WAF from GitHub's /meta endpoint"
  handler     = "github-actions.handler"
  runtime     = "nodejs24.x"
  timeout     = 60
  memory_size = 256

  filename         = data.archive_file.github_actions_ip_updater.output_path
  source_code_hash = data.archive_file.github_actions_ip_updater.output_base64sha256

  error_alarm_topic_arn = local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]
  alarm_component       = local.alarm_component
  alarm_repository      = local.alarm_tags["github.com/project-slug"]

  # The log destination is in eu-west-1 and these log groups are in us-east-1
  forward_logs_to_elastic = false

  dead_letter_config = {
    # Read from the policy so the function waits for sqs:SendMessage on its new role
    target_arn = jsondecode(aws_iam_role_policy.github_actions_ip_updater_dlq.policy).Statement[0].Resource
  }

  environment = {
    variables = {
      IP_SET_ID = aws_wafv2_ip_set.github_actions.id
    }
  }
}

data "archive_file" "github_actions_ip_updater" {
  type        = "zip"
  output_path = "${path.module}/ip-updaters/github-actions.js.zip"

  source {
    content  = file("${path.module}/ip-updaters/github-actions.js")
    filename = "github-actions.js"
  }

  source {
    content  = file("${path.module}/ip-updaters/waf-updater.js")
    filename = "waf-updater.js"
  }
}

resource "aws_sqs_queue" "github_actions_ip_updater_dlq" {
  name = "lambda-github-actions-ip-updater_dlq"
}

resource "aws_iam_role_policy" "github_actions_ip_updater_dlq" {
  name = "lambda-dlq"
  role = module.github_actions_ip_updater.lambda_role.name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "sqs:SendMessage"
        Resource = aws_sqs_queue.github_actions_ip_updater_dlq.arn
      }
    ]
  })
}

# These moved from cache/modules/lambda to terraform-aws-lambda (#13992)
moved {
  from = module.github_actions_ip_updater.aws_lambda_function.lambda_function
  to   = module.github_actions_ip_updater.aws_lambda_function.main
}

moved {
  from = module.github_actions_ip_updater.aws_cloudwatch_log_group.cloudwatch_log_group
  to   = module.github_actions_ip_updater.aws_cloudwatch_log_group.lambda
}

moved {
  from = module.github_actions_ip_updater.aws_sqs_queue.lambda_dlq
  to   = aws_sqs_queue.github_actions_ip_updater_dlq
}

# The key is the value of chatbot_topic_arns["us-east-1"]; moved addresses have to be literal
moved {
  from = module.github_actions_ip_updater.aws_cloudwatch_metric_alarm.lambda_alarm
  to   = module.github_actions_ip_updater.aws_cloudwatch_metric_alarm.lambda_errors["arn:aws:sns:us-east-1:760097843905:alerting-chatbot-events"]
}

# Grant Lambda permission to read and update the WAF IP set
resource "aws_iam_role_policy" "github_actions_ip_updater_waf_access" {
  name = "waf-ipset-access"
  role = module.github_actions_ip_updater.lambda_role.name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "wafv2:GetIPSet",
          "wafv2:UpdateIPSet"
        ]
        Resource = aws_wafv2_ip_set.github_actions.arn
      }
    ]
  })
}

# EventBridge rule to trigger Lambda daily at 3 AM UTC
resource "aws_cloudwatch_event_rule" "github_actions_ip_update_schedule" {
  name                = "github-actions-ip-update-daily"
  description         = "Trigger GitHub Actions IP update Lambda daily"
  schedule_expression = "cron(0 3 * * ? *)" # 3 AM UTC every day (1 hour after Google bot updater)
}

resource "aws_cloudwatch_event_target" "github_actions_ip_updater" {
  rule      = aws_cloudwatch_event_rule.github_actions_ip_update_schedule.name
  target_id = "GitHubActionsIPUpdater"
  arn       = module.github_actions_ip_updater.lambda.arn
}

resource "aws_lambda_permission" "allow_eventbridge_github_actions" {
  statement_id  = "AllowExecutionFromEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = module.github_actions_ip_updater.lambda.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.github_actions_ip_update_schedule.arn
}

# CloudWatch alarm for Lambda throttling
resource "aws_cloudwatch_metric_alarm" "github_actions_ip_updater_throttles" {
  alarm_name          = "lambda-github-actions-ip-updater-throttles"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "Throttles"
  namespace           = "AWS/Lambda"
  period              = "300"
  statistic           = "Sum"
  threshold           = "0"

  dimensions = {
    FunctionName = module.github_actions_ip_updater.lambda.function_name
  }

  alarm_description = "[component=${local.alarm_component} severity=medium] Alert when GitHub Actions IP updater Lambda is throttled"
  alarm_actions     = [local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]]

  tags = merge(local.alarm_tags, { severity = "medium" })
}

# CloudWatch alarm for validation failures (when IP change > 10%)
resource "aws_cloudwatch_log_metric_filter" "github_actions_ip_change_validation_failure" {
  name           = "github-actions-ip-validation-failure"
  log_group_name = "/aws/lambda/${module.github_actions_ip_updater.lambda.function_name}"
  pattern        = "\"IP content change of\" \"exceeds maximum allowed\""

  metric_transformation {
    name      = "ValidationFailures"
    namespace = "GitHubActionsIPUpdater"
    value     = "1"
  }

  depends_on = [module.github_actions_ip_updater]
}

resource "aws_cloudwatch_metric_alarm" "github_actions_ip_change_validation_failure" {
  alarm_name          = "lambda-github-actions-ip-validation-failure"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "ValidationFailures"
  namespace           = "GitHubActionsIPUpdater"
  period              = "300"
  statistic           = "Sum"
  threshold           = "0"
  treat_missing_data  = "notBreaching"

  alarm_description = "[component=${local.alarm_component} severity=medium] Alert when GitHub Actions IP update fails validation (>10% change detected)"
  alarm_actions     = [local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]]

  tags = merge(local.alarm_tags, { severity = "medium" })
}

# Output for manual testing
output "github_actions_ip_updater_lambda_name" {
  value       = module.github_actions_ip_updater.lambda.function_name
  description = "Name of the Lambda function that updates GitHub Actions IPs"
}
