module "e2e_cert" {
  source = "github.com/wellcomecollection/terraform-aws-acm-certificate?ref=v1.0.0"

  domain_name = "www-e2e.wellcomecollection.org"

  subject_alternative_names = [
    "content.www-e2e.wellcomecollection.org",
    "works.www-e2e.wellcomecollection.org",
    "identity.www-e2e.wellcomecollection.org",
    "*.www-e2e.wellcomecollection.org",
  ]

  zone_id = data.aws_route53_zone.zone.id

  # The `aws.dns` provider should be a provider with permission to modify
  # DNS records in the `zone_id` Hosted Zone.
  providers = {
    aws.dns = aws.dns
  }
}

module "e2e_wc_org_cloudfront_distribution" {
  source = "./modules/wc_org_cloudfront"

  namespace = "e2e"
  aliases = [
    "www-e2e.wellcomecollection.org",
    "content.www-e2e.wellcomecollection.org",
    "works.www-e2e.wellcomecollection.org",
    "identity.www-e2e.wellcomecollection.org"
  ]

  assets_origin = {
    bucket_endpoint = data.terraform_remote_state.assets.outputs.bucket_domain_name
    website_uri     = data.terraform_remote_state.assets.outputs.website_uri
  }
  load_balancer_dns = data.terraform_remote_state.experience.outputs.e2e["alb_dns_name"]

  certificate_arn = module.e2e_cert.arn

  lambda_arns = {
    request = aws_lambda_function.edge_lambda_request.qualified_arn
  }

  cache_policies    = module.cloudfront_policies.cache_policies
  request_policies  = module.cloudfront_policies.request_policies
  response_policies = module.cloudfront_policies.response_policies
  waf_ip_allowlist  = local.waf_ip_allowlist

  google_bots_ip_set_arn    = aws_wafv2_ip_set.google_bots.arn
  github_actions_ip_set_arn = aws_wafv2_ip_set.github_actions.arn
  header_shared_secret      = local.current_shared_secret

  # Proven on stage; see cloudfront_prod.tf.
  enable_unrecognised_host_block = true

  # Trialling the geo consent challenge here before prod; stage's country
  # block makes it unreachable there.
  enable_geo_challenge              = true
  search_challenge_immunity_seconds = 14400

  # Testing the APAC /works CAPTCHA here, since stage blocks APAC countries
  # (platform-infrastructure#730). Limit forced low for the test.
  apac_works_budget_action = "captcha"
  apac_works_budget_limit  = 10
}
