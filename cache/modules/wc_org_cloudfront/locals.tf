locals {
  alb_origin_id    = "origin"
  assets_origin_id = "S3-${var.assets_origin.website_uri}"

  all_methods       = ["HEAD", "GET", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
  stateless_methods = ["HEAD", "GET", "OPTIONS"]

  # Shared by geo-rate-limit-APAC and the crawler budgets that sit ahead of it.
  apac_rate_limit_countries = ["CN", "SG", "HK", "VN"]

  # apac-fleet-rate-limit and fleet-items-rate-limit's crawler. Its JA4 suffix
  # rotates since 2026-12-18; the prefix alone is shared with ordinary Chrome,
  # so the rules also need its exact Accept-Language.
  crawler_fleet_ja4_regex = "^(t13d1517h2_8daaf6152771_dcad5a053991|t13d1518h2_8daaf6152771_[0-9a-f]{12})$"

  # Work pages and their client-side navigation data, for apac-works-budget.
  works_path_regex = "^(/_next/data/[^/]+)?/works([/.]|$)"

  # Use disabled caching for e2e environment to ensure tests always run against fresh content
  # This eliminates the need for CloudFront cache invalidation before test runs
  cache_policy_name = var.namespace == "e2e" ? "Managed-CachingDisabled" : "weco-apps"

  lambda_associations = [
    {
      event_type = "origin-request"
      lambda_arn = var.lambda_arns.request
    }
  ]

  # Beta test assignment (RFC 094), on the behaviours that serve pages
  function_associations = var.function_arns == null ? [] : [
    {
      event_type   = "viewer-request"
      function_arn = var.function_arns.request
    },
    {
      event_type   = "viewer-response"
      function_arn = var.function_arns.response
    }
  ]
}
