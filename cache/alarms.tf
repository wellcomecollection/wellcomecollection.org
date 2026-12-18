# CloudFront metrics live in us-east-1, which is this configuration's
# default region. The Chatbot topic renders the alarm in Slack.
resource "aws_cloudwatch_metric_alarm" "prod_cloudfront_5xx" {
  alarm_name          = "wc-org-prod-cloudfront-5xx-alarm"
  alarm_description   = "[component=${local.alarm_component} severity=high] wellcomecollection.org is serving over 2% 5xx responses to visitors. If wc-org-prod-origin-5xx-alarm is firing too, the apps are failing and stale pages are not covering it. If only this one is, CloudFront may not be reaching the apps at all."
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "5xxErrorRate"
  namespace           = "AWS/CloudFront"
  period              = 300
  statistic           = "Average"
  threshold           = 2
  treat_missing_data  = "notBreaching"

  dimensions = {
    DistributionId = module.prod_wc_org_cloudfront_distribution.distribution_id
    Region         = "Global"
  }

  alarm_actions = [local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]]
  ok_actions    = [local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]]

  tags = merge(local.alarm_tags, { severity = "high" })
}

# The beta test functions add cookies to the cache key on pages a test
# covers, so a test that splits the cache too finely shows here first. The
# hourly hit rate ran 58% to 69% a day from 23 to 29 November 2026.
resource "aws_cloudwatch_metric_alarm" "prod_cloudfront_cache_hit_rate" {
  alarm_name          = "wc-org-prod-cloudfront-cache-hit-rate"
  alarm_description   = "[component=${local.alarm_component} severity=medium] wellcomecollection.org's cache hit rate has been under 45% for three hours. Check whether a running beta test is splitting the cache."
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CacheHitRate"
  namespace           = "AWS/CloudFront"
  period              = 3600
  statistic           = "Average"
  threshold           = 45
  treat_missing_data  = "notBreaching"

  dimensions = {
    DistributionId = module.prod_wc_org_cloudfront_distribution.distribution_id
    Region         = "Global"
  }

  alarm_actions = [local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]]
  ok_actions    = [local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]]

  tags = merge(local.alarm_tags, { severity = "medium" })
}

# The regional rate limits share one budget per region, so while one is over
# its limit every request from that region gets a 429. A minute with blocks is
# a minute the region was throttled; 20 such minutes in an hour means readers
# there are being turned away, not a single-client burst.
locals {
  regional_rate_limits = {
    us    = { rule = "geo-rate-limit-USA-prod", region = "the US" }
    apac  = { rule = "geo-rate-limit-apac-prod", region = "CN, HK, SG and VN" }
    latam = { rule = "geo-rate-limit-latam-prod", region = "Brazil" }
  }
}

resource "aws_cloudwatch_metric_alarm" "prod_regional_rate_limit" {
  for_each = local.regional_rate_limits

  alarm_name          = "wc-org-prod-regional-rate-limit-${each.key}"
  alarm_description   = "[component=${local.alarm_component} severity=medium] ${each.value.rule} has blocked requests in 20 of the last 60 minutes, so readers in ${each.value.region} are getting 429s. Find the client filling the budget in the WAF logs."
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 60
  datapoints_to_alarm = 20
  metric_name         = "BlockedRequests"
  namespace           = "AWS/WAFV2"
  period              = 60
  statistic           = "Sum"
  threshold           = 0
  treat_missing_data  = "notBreaching"

  dimensions = {
    WebACL = "weco-cloudfront-acl-prod"
    Rule   = each.value.rule
  }

  alarm_actions = [local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]]
  ok_actions    = [local.monitoring_infra["chatbot_topic_arns"]["us-east-1"]]

  tags = merge(local.alarm_tags, { severity = "medium" })
}

# Alert routing tags (wellcomecollection/docs adr/alert_routing.md). CloudFront
# and the WAF IP updaters serve the website, so they report as its Component.
locals {
  alarm_component = "content"

  alarm_tags = {
    "backplane:component"     = local.alarm_component
    "github.com/project-slug" = "wellcomecollection/wellcomecollection.org"
  }
}
