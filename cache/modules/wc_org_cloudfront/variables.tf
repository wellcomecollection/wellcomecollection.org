variable "load_balancer_dns" {
  type = string
}

variable "aliases" {
  type = set(string)
}

variable "namespace" {
  type = string
}

variable "assets_origin" {
  type = object({
    bucket_endpoint = string
    website_uri     = string
  })
}

variable "lambda_arns" {
  type = object({
    request = string
  })
}

variable "function_arns" {
  type = object({
    request  = string
    response = string
  })
  default     = null
  description = "Beta test CloudFront Functions (RFC 094); null leaves them off this distribution"
}

variable "certificate_arn" {
  type = string
}

variable "cache_policies" {
  # name -> id
  type = map(string)
}

variable "request_policies" {
  # name -> id
  type = map(string)
}

variable "response_policies" {
  # name -> id
  type = map(string)
}

variable "waf_ip_allowlist" {
  type    = set(string)
  default = []
}

variable "header_shared_secret" {
  type = string
}

variable "allowed_countries" {
  type    = list(string)
  default = []
}

variable "google_bots_ip_set_arn" {
  type        = string
  description = "ARN of the shared google-bots IP set (defined at root level)"
}

variable "github_actions_ip_set_arn" {
  type        = string
  description = "ARN of the shared github-actions IP set (defined at root level)"
}

variable "enable_unrecognised_host_block" {
  type        = bool
  default     = false
  description = "Block requests whose Host header is not one of the distribution's aliases (in practice, its *.cloudfront.net default domain). These fail TLS verification at the origin and pollute the 5xx alarm. Prove on stage before enabling elsewhere."
}

variable "extra_allowed_hosts" {
  type        = set(string)
  default     = []
  description = "Hostnames beyond this distribution's aliases that the unrecognised-host block must accept. A web ACL evaluates traffic for every distribution associated with it, so any other distribution sharing this ACL must have its aliases listed here or the rule will 403 them."
}

variable "blocked_user_agent_patterns" {
  type        = list(string)
  default     = []
  description = "Regular expressions matched against the User-Agent; matches are blocked at the end of the ACL. Prove on stage before enabling elsewhere."
}

variable "count_hosts" {
  type        = set(string)
  default     = []
  description = "Hostnames whose requests are counted at the end of the ACL, so allowed requests for them reach the WAF logs. Count only; changes no response."
}

variable "enable_search_challenge" {
  type        = bool
  default     = false
  description = "Serve a silent JS challenge to token-less clients on /search* pages. High-risk: prove on stage before enabling elsewhere."
}

variable "enable_items_challenge" {
  type        = bool
  default     = false
  description = "Serve a silent JS challenge to token-less clients on /works/<id>/items pages, reusing search_challenge_immunity_seconds. High-risk: prove on stage before enabling elsewhere."
}

variable "enable_search_sqli_exemption" {
  type        = bool
  default     = false
  description = "Stop the SQLi_QUERYARGUMENTS managed rule blocking /search pages, keeping it as a block everywhere else. Prove on stage before enabling elsewhere."
}

variable "enable_geo_challenge" {
  type        = bool
  default     = false
  description = "Serve the silent JS challenge instead of a CAPTCHA on the geo consent rules, reusing search_challenge_immunity_seconds. Prove on e2e before enabling elsewhere; stage's allowed_countries block keeps these rules from firing there."
}

variable "enable_search_legacy_ua_block" {
  type        = bool
  default     = false
  description = "Block /search* requests claiming a Chrome major version below 100, ahead of the billed search challenge. Prove on stage before enabling elsewhere."
}

variable "enable_search_missing_lang_block" {
  type        = bool
  default     = false
  description = "Block /search* requests with no Accept-Language header, ahead of the billed search challenge. Real browsers always send it. Prove on stage before enabling elsewhere."
}

variable "enable_works_fabricated_ua_block" {
  type        = bool
  default     = false
  description = "Block fabricated-browser traffic on /works*, /images* and /concepts*: a browser-posing User-Agent with no Accept-Language and no self-identification. Exempts honest crawlers, link-preview fetchers and user-triggered AI agents. Prove on stage before enabling elsewhere."
}

variable "enable_works_www_rate_limit" {
  type        = bool
  default     = false
  description = "Rate-limit, as one shared budget, requests to the works.www alias or with a works.www Referer, ahead of the shared US limit."
}

variable "works_www_rate_limit" {
  type        = number
  default     = 300
  description = "Requests a minute allowed in total for works-www-rate-limit before it answers 429."
}

variable "concepts_budget_action" {
  type        = string
  default     = "off"
  description = "concepts-budget, one shared rate budget for /concepts/<id> pages: off, count, or challenge (tokenless requests get a silent challenge while over the limit). Count first to set the limit; prove challenge on stage before prod."

  validation {
    condition     = contains(["off", "count", "challenge"], var.concepts_budget_action)
    error_message = "concepts_budget_action must be off, count or challenge."
  }
}

variable "concepts_budget_limit" {
  type        = number
  default     = 900
  description = "Requests a minute to /concepts/<id> pages, from everyone together, before concepts-budget acts. Normal peaks were about 550 a minute and crawler waves 1,200 to 3,000 in November and December 2026."
}

variable "enable_apac_crawler_budgets" {
  type        = bool
  default     = false
  description = "Give an identified crawler its own shared rate budget ahead of geo-rate-limit-APAC, so it stops filling the regional budget readers rely on."
}

variable "enable_fleet_items_budget" {
  type        = bool
  default     = false
  description = "Give apac-fleet-rate-limit's crawler a shared rate budget on item pages from the US and Mexico."
}

variable "apac_works_budget_action" {
  type        = string
  default     = "off"
  description = "apac-works-budget, one shared rate budget for /works requests from the APAC countries: off, count, block (429 while over the limit) or captcha (a puzzle while over the limit for requests without a recent CAPTCHA solve). With block or captcha, /works leaves geo-rate-limit-APAC's scope. Count first to set the limit."

  validation {
    condition     = contains(["off", "count", "block", "captcha"], var.apac_works_budget_action)
    error_message = "apac_works_budget_action must be off, count, block or captcha."
  }
}

variable "apac_works_budget_limit" {
  type        = number
  default     = 150
  description = "Requests a minute to /works from the APAC countries, from everyone together, before apac-works-budget acts. Provisional until a week of count data."
}

variable "apac_works_captcha_immunity_seconds" {
  type        = number
  default     = 86400
  description = "How long a solved apac-works-budget CAPTCHA stays valid. Readers share the budget with crawlers, so a day keeps it to one puzzle a day."

  validation {
    condition     = var.apac_works_captcha_immunity_seconds >= 60 && var.apac_works_captcha_immunity_seconds <= 259200 && floor(var.apac_works_captcha_immunity_seconds) == var.apac_works_captcha_immunity_seconds
    error_message = "apac_works_captcha_immunity_seconds must be a whole number of seconds between 60 and 259200 (3 days), the range AWS WAF accepts."
  }
}

variable "apac_crawler_rate_limit" {
  type        = number
  default     = 30
  description = "Requests a minute allowed to each APAC crawler budget before it answers 429. These requests also count towards geo-rate-limit-APAC, so keep it well under that limit."
}

variable "bot_control_inspection_level" {
  type        = string
  default     = "COMMON"
  description = "Bot Control inspection level. TARGETED also scopes the rule group down to /search* (it is billed at 10x per request analysed) and starts its TGT_ rules in count mode."

  validation {
    condition     = contains(["COMMON", "TARGETED"], var.bot_control_inspection_level)
    error_message = "bot_control_inspection_level must be COMMON or TARGETED."
  }
}

variable "search_challenge_immunity_seconds" {
  type        = number
  default     = 300
  description = "How long a solved challenge token stays valid; applies to the search and items challenge rules and, with enable_geo_challenge, the geo consent rules, since tokens are per web ACL. 300 is the AWS default; longer values mean fewer billed re-challenges for real users but a longer window for a token-holding client before it is re-challenged."

  validation {
    condition     = var.search_challenge_immunity_seconds >= 60 && var.search_challenge_immunity_seconds <= 259200 && floor(var.search_challenge_immunity_seconds) == var.search_challenge_immunity_seconds
    error_message = "search_challenge_immunity_seconds must be a whole number of seconds between 60 and 259200 (3 days), the range AWS WAF accepts."
  }
}

variable "enable_waf_logging" {
  type        = bool
  default     = false
  description = "Log non-allowed (blocked/counted/challenged) WAF requests to CloudWatch Logs"
}
