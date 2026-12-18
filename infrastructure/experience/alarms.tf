# The CloudFront 5xx alarm (cache/alarms.tf) only sees what visitors get.
# CloudFront will serve stale pages as 200s if the origin fails, so this watches the errors the apps themselves send back.
#
# ELB 5xx covers the load balancer failing on the apps' behalf, e.g. a 503 when
# no task is healthy. The total is built from the response counts rather than
# RequestCount: RequestCount includes requests where a target was picked, so it
# already has the load balancer's 502s and 504s but not its 503s, and adding
# ELB 5xx to it would count some errors twice and understate the rate.
resource "aws_cloudwatch_metric_alarm" "prod_origin_5xx" {
  alarm_name          = "wc-org-prod-origin-5xx-alarm"
  alarm_description   = "[component=${local.alarm_component} severity=high] The wellcomecollection.org apps are returning over 2% 5xx responses to CloudFront. If wc-org-prod-cloudfront-5xx-alarm is not firing too, visitors are mostly getting stale pages rather than errors, so check the apps and their APIs even if the site looks fine."
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  threshold           = 2
  treat_missing_data  = "notBreaching"

  metric_query {
    id          = "error_rate"
    expression  = "100 * (FILL(target_5xx, 0) + FILL(elb_5xx, 0)) / (FILL(target_2xx, 0) + FILL(target_3xx, 0) + FILL(target_4xx, 0) + FILL(target_5xx, 0) + FILL(elb_5xx, 0))"
    label       = "Origin 5xx rate (%)"
    return_data = true
  }

  dynamic "metric_query" {
    for_each = {
      target_2xx = "HTTPCode_Target_2XX_Count"
      target_3xx = "HTTPCode_Target_3XX_Count"
      target_4xx = "HTTPCode_Target_4XX_Count"
      target_5xx = "HTTPCode_Target_5XX_Count"
      elb_5xx    = "HTTPCode_ELB_5XX_Count"
    }

    content {
      id = metric_query.key

      metric {
        metric_name = metric_query.value
        namespace   = "AWS/ApplicationELB"
        period      = 300
        stat        = "Sum"

        dimensions = {
          LoadBalancer = module.prod.alb_arn_suffix
        }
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
