# The CloudFront 5xx alarm (cache/alarms.tf) only sees what visitors get.
# CloudFront will serve stale pages as 200s if the origin fails, so this watches the errors the apps themselves send back.
#
# ELB 5xx covers the load balancer failing on the apps' behalf, e.g. a 503 when
# no task is healthy. Those requests aren't always in RequestCount, so they're
# added to the total as well as the errors to keep the rate meaningful.
resource "aws_cloudwatch_metric_alarm" "prod_origin_5xx" {
  alarm_name          = "wc-org-prod-origin-5xx-alarm"
  alarm_description   = "[component=${local.alarm_component} severity=high] The wellcomecollection.org apps are returning over 2% 5xx responses to CloudFront. If wc-org-prod-cloudfront-5xx-alarm is not firing too, visitors are mostly getting stale pages rather than errors, so check the apps and their APIs even if the site looks fine."
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  threshold           = 2
  treat_missing_data  = "notBreaching"

  metric_query {
    id          = "error_rate"
    expression  = "100 * (FILL(target_5xx, 0) + FILL(elb_5xx, 0)) / (FILL(requests, 0) + FILL(elb_5xx, 0))"
    label       = "Origin 5xx rate (%)"
    return_data = true
  }

  metric_query {
    id = "target_5xx"

    metric {
      metric_name = "HTTPCode_Target_5XX_Count"
      namespace   = "AWS/ApplicationELB"
      period      = 300
      stat        = "Sum"

      dimensions = {
        LoadBalancer = module.prod.alb_arn_suffix
      }
    }
  }

  metric_query {
    id = "elb_5xx"

    metric {
      metric_name = "HTTPCode_ELB_5XX_Count"
      namespace   = "AWS/ApplicationELB"
      period      = 300
      stat        = "Sum"

      dimensions = {
        LoadBalancer = module.prod.alb_arn_suffix
      }
    }
  }

  metric_query {
    id = "requests"

    metric {
      metric_name = "RequestCount"
      namespace   = "AWS/ApplicationELB"
      period      = 300
      stat        = "Sum"

      dimensions = {
        LoadBalancer = module.prod.alb_arn_suffix
      }
    }
  }

  alarm_actions = [local.monitoring_infra["chatbot_topic_arns"]["eu-west-1"]]
  ok_actions    = [local.monitoring_infra["chatbot_topic_arns"]["eu-west-1"]]

  tags = merge(local.alarm_tags, { severity = "high" })
}

# Alert routing tags (wellcomecollection/docs adr/alert_routing.md), matching
# the CloudFront alarms in cache/alarms.tf.
locals {
  monitoring_infra = data.terraform_remote_state.monitoring.outputs
  alarm_component  = "content"

  alarm_tags = {
    "backplane:component"     = local.alarm_component
    "github.com/project-slug" = "wellcomecollection/wellcomecollection.org"
  }
}
