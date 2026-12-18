locals {
  // These two limits count over 5 minutes (WAF's default); 
  // the other rate rules set their own windows.

  // We saw significant performance degradation for
  // random (404ing) requests at about 8-10k transactions per minute,
  // which led us to set this initially to 5000. We later saw non-random
  // requests (ie, to non-404ing URLs) that were causing the content application
  // to struggle at around 800tpm, leading us to halve that number.
  blanket_rate_limit = 2500

  // A more restrictive limit for expensive URLs (eg /works)
  // Prefix matches, so subpaths like /search/works and /works/{id}/items
  // are covered too.
  restrictive_rate_limit  = 1000
  restricted_path_regexes = ["^\\/works", "^\\/images", "^\\/concepts", "^\\/search"]

  // These come from the information security team
  // Qualys is an "enterprise vulnerability management tool"
  // They get the list from the Qualys Cloud Portal
  qualys_scanner_ips = toset([
    "151.104.35.212",
    "151.104.35.215",
    "151.104.32.131",
    "151.104.32.115",
    "151.104.34.237",
    "151.104.34.255",
    "151.104.35.70",
    "151.104.33.138",
    "151.104.33.133",
    "151.104.35.241",
    "151.104.35.184",
    "151.104.33.225",
    "151.104.33.135",
    "151.104.34.102",
    "151.104.34.22",
    "151.104.34.6",
    "151.104.32.9",
  ])

  ip_allowlist = setunion(var.waf_ip_allowlist, local.qualys_scanner_ips)

  cidr_watchlist = [
    "20.49.161.16/28",
    "20.77.132.128/28"
  ]

  // This is the complete list of Bot Control rules from
  // https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-bot.html
  //
  // For ease of maintenance, we have the complete list here and comment out the rules we want
  // enabled.
  // Everything that is not commented out in this list will be disabled by setting its action to count.
  //
  // Config and rationale currently reflect @jamieparkinson's understanding 2024-01-03
  //
  // TL;DR comment out a rule if you want to enable it
  bot_control_rule_no_block_list = [
    "CategoryAdvertising",       // No substantial traffic
    "CategoryArchiver",          // Traffic is always desirable
    "CategoryContentFetcher",    // Traffic is always desirable
    "CategoryEmailClient",       // Traffic is always desirable
    "CategoryHttpLibrary",       // High-risk for breaking scripts and other application services
    "CategoryLinkChecker",       // No substantial traffic
    "CategoryMiscellaneous",     // No substantial traffic
    "CategoryMonitoring",        // Traffic is always desirable
    "CategoryScrapingFramework", // No substantial traffic
    "CategorySearchEngine",      // Traffic is always desirable
    "CategorySecurity",          // Traffic is always desirable
    // "CategorySeo",            // Unverified SEO bots are the source of the _vast_ majority of our bot traffic
    "CategorySocialMedia",       // Traffic is always desirable
    "CategoryAI",                // No substantial traffic
    "SignalAutomatedBrowser",    // No substantial traffic
    "SignalKnownBotDataCenter",  // Known bot data centres include "good" bots such as Updown
    "SignalNonBrowserUserAgent", // High risk for breaking scripts and other application services
  ]

  // The targeted-inspection rules start in count mode: they label /search
  // traffic for analysis without acting. Remove a rule from this list to
  // enable its default action once the labelled traffic shows it's safe.
  bot_control_targeted_count_list = [
    // CAUTION: names must exactly match the rules in the pinned rule set
    // version (aws wafv2 describe-managed-rule-group); an override for a
    // name that does not exist is silently ignored and the real rule runs
    // with its default action (CAPTCHA or Block for several of these).
    "TGT_VolumetricIpTokenAbsent",
    "TGT_VolumetricSession",
    "TGT_VolumetricSessionMaximum",
    "TGT_SignalBrowserAutomationExtension",
    "TGT_SignalAutomatedBrowser",
    "TGT_SignalBrowserInconsistency",
    "TGT_TokenAbsent",
    "TGT_TokenReuseIpLow",
    "TGT_TokenReuseIpMedium",
    "TGT_TokenReuseIpHigh",
    "TGT_TokenReuseCountryLow",
    "TGT_TokenReuseCountryMedium",
    "TGT_TokenReuseCountryHigh",
    "TGT_TokenReuseAsnLow",
    "TGT_TokenReuseAsnMedium",
    "TGT_TokenReuseAsnHigh",
    "TGT_ML_CoordinatedActivityLow",
    "TGT_ML_CoordinatedActivityMedium",
    "TGT_ML_CoordinatedActivityHigh",
  ]

  // Unverified SEO crawlers blocked unconditionally, site-wide. This
  // replaces Bot Control's CategorySeo coverage, which only sees /search
  // once the group is scoped down for targeted inspection. Measured
  // 2026-07-07: SemrushBot was ~85% of CategorySeo's blocks.
  seo_block_user_agents = [
    "SemrushBot",
    "DotBot",
    "MJ12bot",
    "MojeekBot",
    "TinEye",
    "yacybot",
  ]
}

resource "aws_wafv2_web_acl" "wc_org" {
  name        = "weco-cloudfront-acl-${var.namespace}"
  description = "Access control for the wellcomecollection.org CloudFront distributions"
  scope       = "CLOUDFRONT"

  default_action {
    allow {}
  }

  dynamic "rule" {
    for_each = length(var.allowed_countries) > 0 ? [1] : []
    content {
      name     = "geo-restriction"
      priority = 0

      action {
        block {}
      }

      statement {
        not_statement {
          statement {
            geo_match_statement {
              country_codes = var.allowed_countries
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "geo-restriction-${var.namespace}"
      }
    }
  }

  dynamic "rule" {
    for_each = var.enable_unrecognised_host_block ? [1] : []
    content {
      name     = "unrecognised-host-block"
      priority = 1

      action {
        block {}
      }

      // Requests whose Host header is not one of this distribution's aliases
      // (in practice, its *.cloudfront.net default domain) fail TLS
      // verification at the ALB origin and surface as 502s, polluting the
      // 5xxErrorRate alarm. Turn them away with a 403 before the allow rules
      // below, which would otherwise let them through to the origin.
      // Explicit default ports (alias:443, alias:80) are a legal Host form
      // that CloudFront accepts for our aliases, so match those too.
      statement {
        not_statement {
          statement {
            or_statement {
              dynamic "statement" {
                for_each = toset(flatten([for a in setunion(var.aliases, var.extra_allowed_hosts) : [a, "${a}:443", "${a}:80"]]))
                content {
                  byte_match_statement {
                    positional_constraint = "EXACTLY"
                    search_string         = lower(statement.value)

                    field_to_match {
                      single_header {
                        name = "host"
                      }
                    }

                    text_transformation {
                      priority = 0
                      type     = "LOWERCASE"
                    }
                  }
                }
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "unrecognised-host-block-${var.namespace}"
      }
    }
  }

  rule {
    name     = "ip-allowlist"
    priority = 2

    action {
      allow {}
    }

    statement {
      ip_set_reference_statement {
        arn = aws_wafv2_ip_set.allowlist.arn
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = false
      sampled_requests_enabled   = false
      metric_name                = "weco-cloudfront-acl-allowlist-${var.namespace}"
    }
  }

  rule {
    name     = "ip-blocklist"
    priority = 3

    action {
      block {}
    }

    statement {
      ip_set_reference_statement {
        arn = aws_wafv2_ip_set.blocklist.arn
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-acl-blocklist-${var.namespace}"
    }
  }

  rule {
    name     = "ip-watchlist"
    priority = 4

    action {
      count {}
    }

    statement {
      ip_set_reference_statement {
        arn = aws_wafv2_ip_set.watchlist.arn
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-acl-watchlist-${var.namespace}"
    }
  }

  rule {
    name     = "allow-google-bots"
    priority = 5

    action {
      allow {}
    }

    statement {
      and_statement {
        statement {
          ip_set_reference_statement {
            arn = var.google_bots_ip_set_arn
          }
        }
        statement {
          byte_match_statement {
            positional_constraint = "CONTAINS"
            search_string         = "Googlebot"

            field_to_match {
              single_header {
                name = "user-agent"
              }
            }

            text_transformation {
              priority = 0
              type     = "NONE"
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "allow-google-bots-${var.namespace}"
    }
  }

  rule {
    name     = "allow-github-actions"
    priority = 6

    action {
      allow {}
    }

    statement {
      ip_set_reference_statement {
        arn = var.github_actions_ip_set_arn
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "allow-github-actions-${var.namespace}"
    }
  }

  rule {
    name     = "managed-ip-blocking"
    priority = 7

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        // https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-ip-rep.html
        name        = "AWSManagedRulesAmazonIpReputationList"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-acl-ip-block-${var.namespace}"
    }
  }

  // Crawlers must always be able to read the file that tells them what not to
  // fetch; the bot rules below share one budget and otherwise refuse it to them.
  rule {
    name     = "allow-robots-txt"
    priority = 8

    action {
      allow {}
    }

    statement {
      byte_match_statement {
        positional_constraint = "EXACTLY"
        search_string         = "/robots.txt"

        field_to_match {
          uri_path {}
        }

        // NONE, not LOWERCASE: paths are case-sensitive and so is the
        // /robots.txt cache behaviour, so case variants belong on the dynamic
        // origin under the normal rate limits rather than exempted here.
        text_transformation {
          priority = 0
          type     = "NONE"
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "allow-robots-txt-${var.namespace}"
    }
  }


  rule {
    name     = "bot-user-agent-manual"
    priority = 9

    action {
      block {}
    }

    statement {
      rate_based_statement {
        aggregate_key_type    = "CONSTANT"
        evaluation_window_sec = 60
        limit                 = 300

        scope_down_statement {
          or_statement {
            statement {
              byte_match_statement {
                positional_constraint = "CONTAINS"
                search_string         = "Amazonbot"

                field_to_match {
                  single_header {
                    name = "user-agent"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }

            statement {
              byte_match_statement {
                positional_constraint = "CONTAINS"
                search_string         = "Applebot"

                field_to_match {
                  single_header {
                    name = "user-agent"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }
            statement {
              byte_match_statement {
                positional_constraint = "CONTAINS"
                search_string         = "Claude-SearchBot"

                field_to_match {
                  single_header {
                    name = "user-agent"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }
            statement {
              byte_match_statement {
                positional_constraint = "CONTAINS"
                search_string         = "ClaudeBot"

                field_to_match {
                  single_header {
                    name = "user-agent"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }
            statement {
              byte_match_statement {
                positional_constraint = "CONTAINS"
                search_string         = "GoogleOther"

                field_to_match {
                  single_header {
                    name = "user-agent"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }
            statement {
              byte_match_statement {
                positional_constraint = "CONTAINS"
                search_string         = "GPTBot"

                field_to_match {
                  single_header {
                    name = "user-agent"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }
            statement {
              byte_match_statement {
                positional_constraint = "CONTAINS"
                search_string         = "PetalBot"

                field_to_match {
                  single_header {
                    name = "user-agent"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "bot-user-agent-manual"
      sampled_requests_enabled   = true
    }
  }

  // Geo consent rules: first-visit traffic from mostly-bot regions gets a
  // CAPTCHA, or the silent challenge with enable_geo_challenge. JS-capable
  // bots pass the challenge, so watch ChallengesSolved and
  // RequestsWithValidChallengeToken here (numbers in wc.org#13665).
  rule {
    name     = "apac-captcha-consent-block"
    priority = 10

    action {
      dynamic "captcha" {
        for_each = var.enable_geo_challenge ? [] : [1]
        content {}
      }
      dynamic "challenge" {
        for_each = var.enable_geo_challenge ? [1] : []
        content {}
      }
    }

    dynamic "challenge_config" {
      for_each = var.enable_geo_challenge ? [1] : []
      content {
        immunity_time_property {
          immunity_time = var.search_challenge_immunity_seconds
        }
      }
    }

    statement {
      and_statement {
        statement {
          geo_match_statement {
            country_codes = ["CN", "JP", "SG", "TW", "VN"]
          }
        }
        statement {
          not_statement {
            statement {
              size_constraint_statement {
                comparison_operator = "GT"
                size                = 0

                field_to_match {
                  cookies {
                    match_pattern {
                      included_cookies = ["CookieControl"]
                    }
                    match_scope       = "ALL"
                    oversize_handling = "MATCH"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "apac-captcha-consent-block"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "latam-captcha-consent-block"
    priority = 11

    action {
      dynamic "captcha" {
        for_each = var.enable_geo_challenge ? [] : [1]
        content {}
      }
      dynamic "challenge" {
        for_each = var.enable_geo_challenge ? [1] : []
        content {}
      }
    }

    dynamic "challenge_config" {
      for_each = var.enable_geo_challenge ? [1] : []
      content {
        immunity_time_property {
          immunity_time = var.search_challenge_immunity_seconds
        }
      }
    }

    statement {
      and_statement {
        statement {
          geo_match_statement {
            country_codes = ["BR"]
          }
        }
        statement {
          not_statement {
            statement {
              size_constraint_statement {
                comparison_operator = "GT"
                size                = 0

                field_to_match {
                  cookies {
                    match_pattern {
                      included_cookies = ["CookieControl"]
                    }
                    match_scope       = "ALL"
                    oversize_handling = "MATCH"
                  }
                }

                text_transformation {
                  priority = 0
                  type     = "NONE"
                }
              }
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "latam-captcha-consent-block"
      sampled_requests_enabled   = true
    }
  }

  // Blocks /search requests whose User-Agent claims a Chrome major version
  // below 100 (released 2017-2022). Chrome auto-updates, so genuinely old
  // majors are vanishingly rare, and the 2026-07 flood rotates these strings
  // (a flat distribution across v60-77, with impossible pairings like Vista +
  // Chrome 76) and never attempts the JS challenge. Blocking here is free;
  // every challenge response the rule below serves instead is billed.
  dynamic "rule" {
    for_each = var.enable_search_legacy_ua_block ? [1] : []
    content {
      name     = "search-legacy-ua-block"
      priority = 12

      action {
        block {}
      }

      statement {
        and_statement {
          statement {
            byte_match_statement {
              positional_constraint = "STARTS_WITH"
              search_string         = "/search"

              field_to_match {
                uri_path {}
              }

              text_transformation {
                priority = 0
                type     = "NONE"
              }
            }
          }

          statement {
            regex_match_statement {
              regex_string = "Chrome/[0-9]{1,2}\\."

              field_to_match {
                single_header {
                  name = "user-agent"
                }
              }

              text_transformation {
                priority = 0
                type     = "NONE"
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "search-legacy-ua-block-${var.namespace}"
      }
    }
  }

  // Blocks /search requests with no Accept-Language header, ahead of the
  // billed challenge. Every real browser sends Accept-Language on every page
  // navigation; the clients that omit it are crawlers and bots that cannot
  // solve the challenge anyway (measured 2026-07-08: 46% of challenged
  // traffic). Blocking here is free; each challenge response is billed.
  dynamic "rule" {
    for_each = var.enable_search_missing_lang_block ? [1] : []
    content {
      name     = "search-missing-lang-block"
      priority = 13

      action {
        block {}
      }

      statement {
        and_statement {
          statement {
            byte_match_statement {
              positional_constraint = "STARTS_WITH"
              search_string         = "/search"

              field_to_match {
                uri_path {}
              }

              text_transformation {
                priority = 0
                type     = "NONE"
              }
            }
          }

          statement {
            not_statement {
              statement {
                size_constraint_statement {
                  comparison_operator = "GT"
                  size                = 0

                  field_to_match {
                    single_header {
                      name = "accept-language"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "NONE"
                  }
                }
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "search-missing-lang-block-${var.namespace}"
      }
    }
  }

  // Blocks fabricated-browser traffic on the works, images and concepts
  // pages, which unlike /search are indexable content with no challenge
  // behind them. The signal is a request that poses as a mainstream browser
  // (Chrome/Safari/Firefox/Edge version token) but sends no Accept-Language
  // and carries no self-identification (no "+http" URL and no "compatible;"
  // token). Real browsers always send Accept-Language; honest bots always
  // self-identify, so this exempts every declared crawler, link-preview
  // fetcher and user-triggered AI agent (measured 2026-07-08) and blocks only
  // the fraud fleet. Crawler-vs-agent policy for honest bots is deliberately
  // left to robots.txt and separate rules; this rule takes no side on it.
  dynamic "rule" {
    for_each = var.enable_works_fabricated_ua_block ? [1] : []
    content {
      name     = "works-fabricated-ua-block"
      priority = 14

      action {
        block {}
      }

      statement {
        and_statement {
          statement {
            or_statement {
              dynamic "statement" {
                for_each = ["/works", "/images", "/concepts"]
                content {
                  byte_match_statement {
                    positional_constraint = "STARTS_WITH"
                    search_string         = statement.value

                    field_to_match {
                      uri_path {}
                    }

                    text_transformation {
                      priority = 0
                      type     = "NONE"
                    }
                  }
                }
              }
            }
          }

          # Poses as a mainstream browser.
          statement {
            regex_match_statement {
              regex_string = "(Chrome|CriOS|Firefox|FxiOS|Edg|Version)/[0-9]"

              field_to_match {
                single_header {
                  name = "user-agent"
                }
              }

              text_transformation {
                priority = 0
                type     = "NONE"
              }
            }
          }

          # No Accept-Language: real browsers always send it.
          statement {
            not_statement {
              statement {
                size_constraint_statement {
                  comparison_operator = "GT"
                  size                = 0

                  field_to_match {
                    single_header {
                      name = "accept-language"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "NONE"
                  }
                }
              }
            }
          }

          # No self-identification: honest bots carry a "+http" contact URL or
          # a "compatible;" token; modern real browsers carry neither.
          statement {
            not_statement {
              statement {
                regex_match_statement {
                  regex_string = "(\\+https?://|compatible;)"

                  field_to_match {
                    single_header {
                      name = "user-agent"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "NONE"
                  }
                }
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "works-fabricated-ua-block-${var.namespace}"
      }
    }
  }

  rule {
    name     = "bot-control-rule-group"
    priority = 15

    // Because the Bot Control rules are quite aggressive, they block some useful bots
    // such as Updown. While we could add overrides for specific bots, we don't want to have to
    // keep coming back here as we use different monitoring services, scripts, etc.
    //
    // Instead, we're starting by disabling most of the more high-risk rules and retaining only the
    // ones like CategorySeo which we know cover the majority of our known-bad bot traffic.
    // Rules can be found here:
    // https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-bot.html
    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesBotControlRuleSet"
        vendor_name = "AWS"
        version     = "Version_3.1"

        managed_rule_group_configs {
          aws_managed_rules_bot_control_rule_set {
            inspection_level        = var.bot_control_inspection_level
            enable_machine_learning = var.bot_control_inspection_level == "TARGETED"
          }
        }

        // TARGETED is billed per request analysed at 10x the COMMON rate, so
        // it is only affordable scoped down to the /search pages it exists to
        // protect. The seo-user-agent-block rule replaces the group's
        // site-wide CategorySeo coverage while this scope-down is active.
        dynamic "scope_down_statement" {
          for_each = var.bot_control_inspection_level == "TARGETED" ? [1] : []
          content {
            byte_match_statement {
              positional_constraint = "STARTS_WITH"
              search_string         = "/search"

              field_to_match {
                uri_path {}
              }

              text_transformation {
                priority = 0
                type     = "NONE"
              }
            }
          }
        }

        dynamic "rule_action_override" {
          for_each = concat(
            local.bot_control_rule_no_block_list,
            var.bot_control_inspection_level == "TARGETED" ? local.bot_control_targeted_count_list : [],
          )
          content {
            name = rule_action_override.value
            action_to_use {
              count {}
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-acl-bot-control-${var.namespace}"
    }
  }

  // Silently challenges clients that don't run JavaScript on /search pages,
  // which are expensive to render and effectively uncacheable. Real browsers
  // solve the challenge invisibly. Only the works search page is
  // noindex,nofollow, so this can affect crawling of the other /search pages.
  //
  // CAUTION: a challenge served to a fetch/XHR or asset request has nowhere
  // to show the challenge page, so the page that made the request breaks.
  // Keep the scope to /search page URLs only, and test any change on stage
  // first.
  dynamic "rule" {
    for_each = var.enable_search_challenge ? [1] : []
    content {
      name     = "search-challenge"
      priority = 16

      action {
        challenge {}
      }

      challenge_config {
        immunity_time_property {
          immunity_time = var.search_challenge_immunity_seconds
        }
      }

      statement {
        byte_match_statement {
          positional_constraint = "STARTS_WITH"
          search_string         = "/search"

          field_to_match {
            uri_path {}
          }

          text_transformation {
            priority = 0
            type     = "NONE"
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "search-challenge-${var.namespace}"
      }
    }
  }

  // The apac-fleet-rate-limit crawler also loads item pages from US and
  // Mexican proxies (about 800k requests a day on 17 Dec 2026), solving
  // items-challenge. Item pages are almost all it requests from there, and a
  // reader who matches loses item availability rather than the page. Runs
  // before items-challenge so the fleet is not challenged first.
  dynamic "rule" {
    for_each = var.enable_fleet_items_budget ? [1] : []
    content {
      name     = "fleet-items-rate-limit"
      priority = 17

      action {
        block {
          custom_response {
            response_code = 429
          }
        }
      }

      statement {
        rate_based_statement {
          aggregate_key_type    = "CONSTANT"
          evaluation_window_sec = 60
          limit                 = var.apac_crawler_rate_limit

          scope_down_statement {
            and_statement {
              statement {
                geo_match_statement {
                  country_codes = ["US", "MX"]
                }
              }

              statement {
                regex_match_statement {
                  regex_string = "^(/_next/data/[^/]+)?/works/[^/]+/items(\\.json)?$"

                  field_to_match {
                    uri_path {}
                  }

                  text_transformation {
                    priority = 0
                    type     = "NONE"
                  }
                }
              }

              statement {
                regex_match_statement {
                  regex_string = local.crawler_fleet_ja4_regex

                  field_to_match {
                    ja4_fingerprint {
                      fallback_behavior = "NO_MATCH"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "NONE"
                  }
                }
              }

              statement {
                byte_match_statement {
                  positional_constraint = "EXACTLY"
                  search_string         = "zh-cn,zh;q=0.9"

                  field_to_match {
                    single_header {
                      name = "accept-language"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "LOWERCASE"
                  }
                }
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "fleet-items-rate-limit-${var.namespace}"
      }
    }
  }

  // JS challenge on /works/<id>/items: since 2026-08-18 a headless fleet on
  // residential proxies (few requests per IP, current browser UAs and headers)
  // loads these pages, so nothing keyed on IP, UA or headers catches it.
  // Page URL only, never assets or /_next data routes; prove on stage first.
  // As with search-challenge, non-Google crawlers and link-preview fetchers
  // receive the challenge instead of the page.
  dynamic "rule" {
    for_each = var.enable_items_challenge ? [1] : []
    content {
      name     = "items-challenge"
      priority = 18

      action {
        challenge {}
      }

      challenge_config {
        immunity_time_property {
          immunity_time = var.search_challenge_immunity_seconds
        }
      }

      statement {
        regex_match_statement {
          regex_string = "^/works/[^/]+/items$"

          field_to_match {
            uri_path {}
          }

          text_transformation {
            priority = 0
            type     = "NONE"
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "items-challenge-${var.namespace}"
      }
    }
  }

  // One shared budget for /concepts/<id> pages: a crawler on residential
  // proxies sends about one request per address from countries with no
  // regional rule, so per-IP and per-country limits never see it; only a
  // limit on the /concepts path does. It runs before the regional limits, so
  // once it starts challenging, the crawler's requests stop counting against
  // them. Page URLs only, as with search-challenge
  // (platform-infrastructure#730).
  dynamic "rule" {
    for_each = var.concepts_budget_action == "off" ? [] : [1]
    content {
      name     = "concepts-budget"
      priority = 19

      action {
        dynamic "count" {
          for_each = var.concepts_budget_action == "count" ? [1] : []
          content {}
        }
        dynamic "challenge" {
          for_each = var.concepts_budget_action == "challenge" ? [1] : []
          content {}
        }
      }

      dynamic "challenge_config" {
        for_each = var.concepts_budget_action == "challenge" ? [1] : []
        content {
          immunity_time_property {
            immunity_time = var.search_challenge_immunity_seconds
          }
        }
      }

      statement {
        rate_based_statement {
          aggregate_key_type    = "CONSTANT"
          evaluation_window_sec = 60
          limit                 = var.concepts_budget_limit

          scope_down_statement {
            regex_match_statement {
              regex_string = "^/concepts/[^/]+$"

              field_to_match {
                uri_path {}
              }

              text_transformation {
                priority = 0
                type     = "NONE"
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "concepts-budget-${var.namespace}"
      }
    }
  }

  // Caps traffic on the works.www alias, which only a crawler uses: it
  // spreads over tens of thousands of addresses (so per-IP limits miss it)
  // and fills geo-rate-limit-USA's shared US budget, getting real US readers
  // 429s. Matches the alias host, and the works.www Referer its page
  // renderer sends when fetching assets from content.www (the site's assets
  // host, which readers use, so it is not matched itself). Measured
  // 2026-11-25: no reader traffic on the alias. Before the US limit so the
  // crawler stops counting there.
  dynamic "rule" {
    for_each = var.enable_works_www_rate_limit ? [1] : []
    content {
      name     = "works-www-rate-limit"
      priority = 20

      action {
        block {
          custom_response {
            response_code = 429
          }
        }
      }

      statement {
        rate_based_statement {
          aggregate_key_type    = "CONSTANT"
          evaluation_window_sec = 60
          limit                 = var.works_www_rate_limit

          scope_down_statement {
            or_statement {
              statement {
                byte_match_statement {
                  positional_constraint = "STARTS_WITH"
                  search_string         = "works.www."

                  field_to_match {
                    single_header {
                      name = "host"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "LOWERCASE"
                  }
                }
              }

              statement {
                byte_match_statement {
                  positional_constraint = "CONTAINS"
                  search_string         = "//works.www.wellcomecollection.org"

                  field_to_match {
                    single_header {
                      name = "referer"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "LOWERCASE"
                  }
                }
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "works-www-rate-limit-${var.namespace}"
      }
    }
  }

  rule {
    name     = "geo-rate-limit-USA"
    priority = 21

    action {
      block {
        custom_response {
          response_code = 429
        }
      }
    }

    statement {
      rate_based_statement {
        aggregate_key_type    = "CONSTANT"
        evaluation_window_sec = 60
        limit                 = 1750

        # Not /_next/static/: nearly all cache hits, and counting them kept normal US traffic over the limit.
        scope_down_statement {
          and_statement {
            statement {
              geo_match_statement {
                country_codes = [
                  "US",
                ]
              }
            }

            statement {
              not_statement {
                statement {
                  byte_match_statement {
                    positional_constraint = "STARTS_WITH"
                    search_string         = "/_next/static/"

                    field_to_match {
                      uri_path {}
                    }

                    text_transformation {
                      priority = 0
                      type     = "NONE"
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "geo-rate-limit-USA-${var.namespace}"
      sampled_requests_enabled   = true
    }
  }

  // Own budget for a crawler that filled geo-rate-limit-APAC's shared budget:
  // a headless Chrome fleet sending zh-CN on proxies in HK, SG and CN
  // (measured 2026-11-29). Its requests under this limit still count towards
  // the APAC budget, so keep the limit low. Fingerprints can change; if APAC
  // blocks climb again, check the JA4s in the WAF logs first. A JA4 is a
  // fingerprint of how the client sets up its HTTPS connection, which tells
  // a real browser apart from a script posing as one.
  dynamic "rule" {
    for_each = var.enable_apac_crawler_budgets ? [1] : []
    content {
      name     = "apac-fleet-rate-limit"
      priority = 22

      action {
        block {
          custom_response {
            response_code = 429
          }
        }
      }

      statement {
        rate_based_statement {
          aggregate_key_type    = "CONSTANT"
          evaluation_window_sec = 60
          limit                 = var.apac_crawler_rate_limit

          scope_down_statement {
            and_statement {
              statement {
                geo_match_statement {
                  country_codes = local.apac_rate_limit_countries
                }
              }

              statement {
                regex_match_statement {
                  regex_string = local.crawler_fleet_ja4_regex

                  field_to_match {
                    ja4_fingerprint {
                      fallback_behavior = "NO_MATCH"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "NONE"
                  }
                }
              }

              # The JA4 is ordinary Chrome's, so the language narrows it to the
              # fleet. Readers with this Chrome set to zh-CN share its budget.
              statement {
                byte_match_statement {
                  positional_constraint = "EXACTLY"
                  search_string         = "zh-cn,zh;q=0.9"

                  field_to_match {
                    single_header {
                      name = "accept-language"
                    }
                  }

                  text_transformation {
                    priority = 0
                    type     = "LOWERCASE"
                  }
                }
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "apac-fleet-rate-limit-${var.namespace}"
      }
    }
  }

  // APAC /works budget (platform-infrastructure#730). Crawlers that pass the
  // geo challenge (88% of the APAC limit's blocks carried a WAF token on
  // 2026-12-13) fill geo-rate-limit-APAC, mostly on /works, so readers on any
  // page get its 429s. Their own budget leaves the shared one for readers on
  // other pages. On block or captcha, /works also leaves the shared budget's
  // scope, since requests under this limit would still count there. A
  // CAPTCHA rather than a block lets readers through while crawlers fill it:
  // the October 2026 geo CAPTCHA stopped these JS-capable crawlers at the
  // puzzle (wellcomecollection.org#13665). Runs after apac-fleet-rate-limit:
  // that fleet solved the CAPTCHA (98% of attempts on 2026-12-15) only to be
  // blocked by its own budget next.
  dynamic "rule" {
    for_each = var.apac_works_budget_action == "off" ? [] : [1]
    content {
      name     = "apac-works-budget"
      priority = 23

      action {
        dynamic "count" {
          for_each = var.apac_works_budget_action == "count" ? [1] : []
          content {}
        }
        dynamic "block" {
          for_each = var.apac_works_budget_action == "block" ? [1] : []
          content {
            custom_response {
              response_code = 429
            }
          }
        }
        dynamic "captcha" {
          for_each = var.apac_works_budget_action == "captcha" ? [1] : []
          content {}
        }
      }

      dynamic "captcha_config" {
        for_each = var.apac_works_budget_action == "captcha" ? [1] : []
        content {
          immunity_time_property {
            immunity_time = var.apac_works_captcha_immunity_seconds
          }
        }
      }

      statement {
        rate_based_statement {
          aggregate_key_type    = "CONSTANT"
          evaluation_window_sec = 60
          limit                 = var.apac_works_budget_limit

          scope_down_statement {
            and_statement {
              statement {
                geo_match_statement {
                  country_codes = local.apac_rate_limit_countries
                }
              }

              statement {
                regex_match_statement {
                  regex_string = local.works_path_regex

                  field_to_match {
                    uri_path {}
                  }

                  text_transformation {
                    priority = 0
                    type     = "NONE"
                  }
                }
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "apac-works-budget-${var.namespace}"
      }
    }
  }

  rule {
    name     = "geo-rate-limit-APAC"
    priority = 24

    action {
      block {
        custom_response {
          response_code = 429
        }
      }
    }

    statement {
      rate_based_statement {
        aggregate_key_type    = "CONSTANT"
        evaluation_window_sec = 60
        limit                 = 250

        // We have seen significant bot traffic from these regions, so we
        // rate limit to a lower threshold. /works has its own budget while
        // apac-works-budget blocks or shows a CAPTCHA.
        scope_down_statement {
          dynamic "geo_match_statement" {
            for_each = contains(["block", "captcha"], var.apac_works_budget_action) ? [] : [1]
            content {
              country_codes = local.apac_rate_limit_countries
            }
          }

          dynamic "and_statement" {
            for_each = contains(["block", "captcha"], var.apac_works_budget_action) ? [1] : []
            content {
              statement {
                geo_match_statement {
                  country_codes = local.apac_rate_limit_countries
                }
              }

              statement {
                not_statement {
                  statement {
                    regex_match_statement {
                      regex_string = local.works_path_regex

                      field_to_match {
                        uri_path {}
                      }

                      text_transformation {
                        priority = 0
                        type     = "NONE"
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "geo-rate-limit-apac-${var.namespace}"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "geo-rate-limit-LATAM"
    priority = 25

    action {
      block {
        custom_response {
          response_code = 429
        }
      }
    }

    statement {
      rate_based_statement {
        aggregate_key_type    = "CONSTANT"
        evaluation_window_sec = 60
        limit                 = 200

        scope_down_statement {
          geo_match_statement {
            // We have seen significant bot traffic from these regions,
            // so we rate limit to a lower threshold.
            country_codes = [
              "BR",
            ]
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "geo-rate-limit-latam-${var.namespace}"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "blanket-rate-limiting"
    priority = 26

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit              = local.blanket_rate_limit
        aggregate_key_type = "IP"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-acl-rate-limit-${var.namespace}"
    }
  }

  rule {
    name     = "restrictive-rate-limiting"
    priority = 27

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit              = local.restrictive_rate_limit
        aggregate_key_type = "IP"

        scope_down_statement {
          regex_pattern_set_reference_statement {
            field_to_match {
              uri_path {}
            }

            arn = aws_wafv2_regex_pattern_set.restricted_urls.arn

            text_transformation {
              priority = 1
              type     = "URL_DECODE"
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-restrictive-rate-limit-${var.namespace}"
    }
  }

  // See: https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-baseline.html#aws-managed-rule-groups-baseline-crs
  rule {
    name     = "core-rule-group"
    priority = 28

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesCommonRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-acl-core-${var.namespace}"
    }
  }

  // See: https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-use-case.html#aws-managed-rule-groups-use-case-sql-db
  rule {
    name     = "sqli-rule-group"
    priority = 29

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesSQLiRuleSet"
        vendor_name = "AWS"

        // Count only, so sqli-query-arguments-block can exempt /search.
        dynamic "rule_action_override" {
          for_each = var.enable_search_sqli_exemption ? ["SQLi_QUERYARGUMENTS"] : []
          content {
            name = rule_action_override.value
            action_to_use {
              count {}
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-acl-sqli-${var.namespace}"
    }
  }

  // See: https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-baseline.html#aws-managed-rule-groups-baseline-known-bad-inputs
  rule {
    name     = "known-bad-inputs-rule-group"
    priority = 30

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesKnownBadInputsRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "weco-cloudfront-acl-known-bad-inputs-${var.namespace}"
    }
  }

  // Replaces Bot Control's site-wide CategorySeo blocking, which only covers
  // /search once the group is scoped down for targeted inspection.
  rule {
    name     = "seo-user-agent-block"
    priority = 31

    action {
      block {}
    }

    statement {
      regex_match_statement {
        regex_string = join("|", local.seo_block_user_agents)

        field_to_match {
          single_header {
            name = "user-agent"
          }
        }

        text_transformation {
          priority = 0
          type     = "NONE"
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      sampled_requests_enabled   = true
      metric_name                = "seo-user-agent-block-${var.namespace}"
    }
  }

  // Count every request for these hosts that reaches the end of the ACL, so
  // the allowed ones land in the WAF logs (the logging filter drops plain
  // allows). Used to see real editor traffic on preview before restricting it.
  dynamic "rule" {
    for_each = length(var.count_hosts) > 0 ? [1] : []
    content {
      name     = "host-count"
      priority = 32

      action {
        count {}
      }

      statement {
        regex_match_statement {
          regex_string = "^(${join("|", [for h in var.count_hosts : replace(h, ".", "\\.")])})(:[0-9]+)?$"

          field_to_match {
            single_header {
              name = "host"
            }
          }

          text_transformation {
            priority = 0
            type     = "LOWERCASE"
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "host-count-${var.namespace}"
      }
    }
  }

  // Blocks self-identifying automation that solves the challenge and loads
  // the origin, e.g. the Lightpanda harvest of item pages since 2026-10-22.
  // Near the end, so it only sees what earlier rules would allow;
  // sqli-query-arguments-block (33) can still block after it.
  dynamic "rule" {
    for_each = length(var.blocked_user_agent_patterns) > 0 ? [1] : []
    content {
      name     = "blocked-user-agent"
      priority = 33

      action {
        block {}
      }

      rule_label {
        name = "blocked-user-agent"
      }

      statement {
        regex_match_statement {
          regex_string = join("|", var.blocked_user_agent_patterns)

          field_to_match {
            single_header {
              name = "user-agent"
            }
          }

          text_transformation {
            priority = 0
            type     = "NONE"
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "blocked-user-agent-${var.namespace}"
      }
    }
  }

  // Blocks what SQLi_QUERYARGUMENTS matches everywhere except /search pages
  // and their Next.js data routes. Catalogue filter labels such as
  // "Keys (Legends)" or "Smith, John, 1700 or 1701-" look like SQL to it, and
  // search arguments only reach Elasticsearch and Prismic, never SQL.
  dynamic "rule" {
    for_each = var.enable_search_sqli_exemption ? [1] : []
    content {
      name     = "sqli-query-arguments-block"
      priority = 34

      action {
        block {}
      }

      statement {
        and_statement {
          statement {
            label_match_statement {
              scope = "LABEL"
              key   = "awswaf:managed:aws:sql-database:SQLi_QueryArguments"
            }
          }

          statement {
            not_statement {
              statement {
                regex_match_statement {
                  // Anchored, with no dots but .json, so ../ paths can't borrow the exemption.
                  regex_string = "^(/_next/data/[^/]+)?/search(/[a-z0-9-]+)?(\\.json)?$"

                  field_to_match {
                    uri_path {}
                  }

                  text_transformation {
                    priority = 0
                    type     = "NONE"
                  }
                }
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        sampled_requests_enabled   = true
        metric_name                = "sqli-query-arguments-block-${var.namespace}"
      }
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    sampled_requests_enabled   = true
    metric_name                = "weco-cloudfront-acl-metric-${var.namespace}"
  }
}

resource "aws_wafv2_regex_pattern_set" "restricted_urls" {
  name  = "restricted-urls-${var.namespace}"
  scope = "CLOUDFRONT"

  dynamic "regular_expression" {
    for_each = local.restricted_path_regexes
    content {
      regex_string = regular_expression.value
    }
  }
}

resource "aws_wafv2_ip_set" "allowlist" {
  name        = "allowlist-${var.namespace}"
  description = "IPs that we do not apply managed WAF rules to"

  scope              = "CLOUDFRONT"
  ip_address_version = "IPV4"

  # These need to be CIDR blocks rather than plain addresses
  addresses = [for ip in local.ip_allowlist : "${ip}/32"]
}

resource "aws_wafv2_ip_set" "blocklist" {
  name        = "blocklist-${var.namespace}"
  description = "IPs blocked outright, an emergency lever for use during incidents"

  scope              = "CLOUDFRONT"
  ip_address_version = "IPV4"

  # Managed with `aws wafv2 update-ip-set` during incidents; terraform
  # ignores the contents so a routine apply cannot revert a live block.
  addresses = []

  lifecycle {
    ignore_changes = [addresses]
  }
}

resource "aws_wafv2_ip_set" "watchlist" {
  name        = "watchlist-${var.namespace}"
  description = "IPs that we do not apply managed WAF rules to, but we want to monitor"

  scope              = "CLOUDFRONT"
  ip_address_version = "IPV4"

  addresses = local.cidr_watchlist
}
