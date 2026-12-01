# Cache

We use CloudFront for the cache of wellcomecollection.org.

- [lambda@edge](#lambdaedge)
  - [Redirector](#redirector)
  - [Toggler (A/B testing)](#toggler-ab-testing)
- [Beta test functions](#beta-test-functions)
- [WAF IP Set Updaters](#waf-ip-set-updaters)

## Beta test functions

Two CloudFront Functions assign visitors to beta tests before the cache lookup ([RFC 094](https://github.com/wellcomecollection/docs/tree/main/rfcs/094-beta-tests)). The request function reads the running tests from a KeyValueStore and writes each visitor's cohort onto the request as `toggle_ID` cookies. The response function stores the visitor's `beta_bucket` and `beta_tests` cookies. Only visitors who have accepted analytics cookies are assigned. Kiosks are never assigned, and staff can leave every test with the `betaTestsExempt` toggle.

The functions are TypeScript in [`edge_lambdas/cloudfront_functions`](./edge_lambdas/cloudfront_functions), compiled to the JavaScript the CloudFront runtime supports. Their tests are in [`edge_lambdas/src/beta_tests.test.ts`](./edge_lambdas/src/beta_tests.test.ts) and run against the compiled output with the Lambda tests.

Terraform ([`beta_tests.tf`](./beta_tests.tf)) creates the functions and their stores and attaches them, and ignores their code. On main, CI compiles the functions and uploads them to S3. The deployment pipeline then deploys them to stage and then prod. For each function it uploads the code, runs it against the events in [`test-events`](./edge_lambdas/cloudfront_functions/test-events) and publishes it only if they all pass. On stage it then waits for the new version to be live and checks that a consenting visitor is assigned to the canary test in the stage store.

## lambda@edge functions

### [Redirector](./edge_lambdas/src/redirector.test.ts)

Redirects traffic at the edge, mitigating against any latency of having to route to a service.

The list is controlled via [a static map of URLs](./edge_lambdas/src/redirects.ts).

We don't control marketing URLs or alias URLs here. Marketing URLs are generally best handled with a
link shortener for tracking etc. Alias URLs, e.g. `/whats-on` are managed with the
[routing of the relevant application](https://github.com/wellcomecollection/wellcomecollection.org/blob/main/content/webapp/server.ts).

`redirector` runs @ the `origin-request` of [the lambda@edgfe lifecycle](https://docs.aws.amazon.com/lambda/latest/dg/lambda-edge.html).

#### Add a redirect

Add the source relative URL and the target in [our static map of URLs](./edge_lambdas/src/redirects.ts).

Create a PR with this change, and once merged and built, run `terraform plan` and if it looks good, `terraform apply`.

Test your redirection in staging after a few minutes. Cache might need to be cleared.

If that works, next step is to apply the changes to prod.
For that, you'll need to change the edge lambda versions in our [locals file](./locals.tf).
You can find that version number in the Lambda AWS app.

Once that has been merged and built, you'll need to reapply Terraform.

### [Toggler](./edge_lambdas/src/toggler.test.ts) (A/B testing)

Randomly assign people into A/B buckets against a `key` that is then available to our webapps.

We do this by setting a `toggle_{key}=true|false` that is then read via the standard toggles method.

```mermaid
sequenceDiagram
participant End_user
participant CloudFront
participant Lambda_origin_request
participant Lambda_origin_response
participant Origin
End_user->>CloudFront: request
CloudFront->>Lambda_origin_request: request
alt is in test
    Lambda_origin_request->>Origin: send default client cookies
else should be in test
    Lambda_origin_request->>Origin: append toggle_x cookie header
    Lambda_origin_request->>Origin: append x-toggled header
end
Origin->>Lambda_origin_response: response
alt has x-toggled header
    Lambda_origin_response->>End_user: send Set-cookie header to x-toggled
end
```

`toggler` runs @ the `origin-request` and `origin-response` of [the lambda@edgfe lifecycle](https://docs.aws.amazon.com/lambda/latest/dg/lambda-edge.html).

The toggler has no tests, and is being replaced by the [beta test functions](#beta-test-functions). New tests are beta tests, defined and started as the [toggles README](../toggles/README.md#4-beta-tests) describes.

## WAF IP Set Updaters

Automated Lambda functions that keep the WAF IP allowlists up to date. See [`ip-updaters/README.md`](./ip-updaters/README.md) for a full description, manual run instructions, and troubleshooting.
