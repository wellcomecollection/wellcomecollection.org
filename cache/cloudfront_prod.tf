module "prod_wc_org_cloudfront_distribution" {
  source = "./modules/wc_org_cloudfront"

  namespace = "prod"
  aliases = [
    "wellcomecollection.org",
    "content.wellcomecollection.org",
    "content.www.wellcomecollection.org",
    "identity.wellcomecollection.org",
    "identity.www.wellcomecollection.org",
    "works.wellcomecollection.org",
    "works.www.wellcomecollection.org",
  ]

  assets_origin = {
    bucket_endpoint = data.terraform_remote_state.assets.outputs.bucket_domain_name
    website_uri     = data.terraform_remote_state.assets.outputs.website_uri
  }
  load_balancer_dns = data.terraform_remote_state.experience.outputs.prod["alb_dns_name"]

  certificate_arn = local.wellcome_cdn_cert_arn
  lambda_arns = {
    request  = data.aws_lambda_function.versioned_edge_lambda_request.qualified_arn
    response = data.aws_lambda_function.versioned_edge_lambda_response.qualified_arn
  }
  function_arns = {
    request  = aws_cloudfront_function.beta_tests_request["prod"].arn
    response = aws_cloudfront_function.beta_tests_response["prod"].arn
  }

  cache_policies    = module.cloudfront_policies.cache_policies
  request_policies  = module.cloudfront_policies.request_policies
  response_policies = module.cloudfront_policies.response_policies
  waf_ip_allowlist  = local.waf_ip_allowlist

  google_bots_ip_set_arn    = aws_wafv2_ip_set.google_bots.arn
  github_actions_ip_set_arn = aws_wafv2_ip_set.github_actions.arn
  header_shared_secret      = local.current_shared_secret

  enable_waf_logging = true

  # Turns scanner traffic to the *.cloudfront.net default domain into 403s
  # instead of origin cert-mismatch 502s that trip the 5xx alarm. This ACL is
  # shared with the preview.wellcomecollection.org distribution, whose
  # hostname must be allowed here: on 2026-08-13 enabling the rule without it
  # 403d preview traffic for 22 minutes.
  enable_unrecognised_host_block = true
  extra_allowed_hosts            = ["preview.wellcomecollection.org"]

  # Proven on stage 2026-10-30: Lightpanda gets 403, browsers unaffected.
  blocked_user_agent_patterns = ["Lightpanda/"]

  # Proven on stage; see the search-challenge rule in the module for why this
  # is high-risk.
  enable_search_challenge = true

  # Checked on stage 2026-08-27 (see the items-challenge rule in the module).
  enable_items_challenge = true

  # Checked on stage 2026-11-23 (see sqli-query-arguments-block in the module).
  enable_search_sqli_exemption = true

  # Blocks fabricated legacy-Chrome UAs before the challenge, cutting billed
  # challenge responses by roughly a third at 2026-07 flood volumes.
  enable_search_legacy_ua_block = true

  # Real users get re-challenged (and re-billed) once per window instead of
  # every 5 minutes.
  search_challenge_immunity_seconds = 14400

  # Targeted Bot Control, scoped to /search with TGT_ rules counting only:
  # labels the flood for analysis without changing enforcement.
  bot_control_inspection_level = "TARGETED"

  # Real browsers always send Accept-Language; the clients that omit it are
  # crawlers and headless bots that never solve the challenge they would
  # otherwise be served (46% of challenged traffic when measured).
  enable_search_missing_lang_block = true

  # Blocks fabricated-browser fraud on the indexable catalogue pages while
  # leaving honest crawlers and user-triggered AI agents untouched.
  enable_works_fabricated_ua_block = true

  # Silent challenge rather than a CAPTCHA for the geo consent rules (wc.org#13665).
  enable_geo_challenge = true

  # Caps traffic on the works.www alias, which only a crawler uses, as one
  # budget, so it stops filling the shared US rate limit.
  enable_works_www_rate_limit = true

  # Two crawlers fill geo-rate-limit-APAC's shared budget most of the day;
  # their own budgets leave it for readers.
  enable_apac_crawler_budgets = true

  # Counting only, to measure /concepts/ waves against the limit before any
  # challenge (platform-infrastructure#730).
  concepts_budget_action = "count"
}

data "aws_lambda_function" "versioned_edge_lambda_request" {
  function_name = "cf_edge_lambda_request"
  qualifier     = local.edge_lambda_request_version
}

data "aws_lambda_function" "versioned_edge_lambda_response" {
  function_name = "cf_edge_lambda_response"
  qualifier     = local.edge_lambda_response_version
}
