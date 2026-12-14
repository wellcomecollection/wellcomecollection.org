# Cache

We use CloudFront for the cache of wellcomecollection.org.

- [lambda@edge](#lambdaedge)
  - [Redirector](#redirector)
- [Beta test functions](#beta-test-functions)
- [WAF IP Set Updaters](#waf-ip-set-updaters)

## Beta test functions

Two CloudFront Functions assign visitors to beta tests before the cache lookup ([RFC 094](https://github.com/wellcomecollection/docs/tree/main/rfcs/094-beta-tests)). The request function reads the running tests from a KeyValueStore. When a visitor is in a test's variant, it sets that test's flag on the request. The response function stores the visitor's `beta_bucket` and `beta_tests` cookies. Only visitors who have accepted analytics cookies are assigned. Kiosks are never assigned, and staff can leave every test with the `betaTestsExempt` toggle.

How the functions handle a visitor's request. The commands that change the running tests are in the [toggles README](../toggles/README.md#4-beta-tests), and how a test combines with a person's own toggle choices is in [Which value applies](../toggles/README.md#which-value-applies).

```mermaid
sequenceDiagram
    participant V as Visitor's browser
    participant RQ as Request function
    participant KVS as KeyValueStore
    participant C as CloudFront cache
    participant W as Webapp
    participant RS as Response function
    V->>RQ: Request with CookieControl, beta_bucket, beta_tests, toggle_*
    Note over RQ: /_next/data requests are matched by the page path inside the URL
    RQ->>KVS: Read the tests key
    KVS-->>RQ: Running tests
    alt Kiosk, or the store can't be read
        Note over RQ: Request goes on unchanged
    else No tests, betaTestsExempt, or no analytics consent
        Note over RQ: Not assigned, but a staff preview still gets its flag's value
        RQ->>RQ: Header x-wc-beta-tests: clear (tells the response function to delete the cookies)
    else Consenting visitor
        RQ->>RQ: Keep each beta_tests entry, or assign a new one from the test id and beta_bucket
        RQ->>RQ: On covered pages, set the flag's cookie for a visitor in the variant
        Note over RQ: A personal toggle_ID of true or false (a test's id) is a preview, kept and not recorded
        Note over RQ: A personal cookie for a test's flag wins over the test, which then isn't recorded
        Note over RQ: A ?toggle= link on the request counts the same as these cookies
        RQ->>RQ: Header x-wc-beta-tests: set, bucket, entries (tells the response function what to store)
    end
    RQ->>C: Request, with toggle_* in the cache key
    opt Cache miss
        C->>W: Request
        W-->>C: Page for that cohort
    end
    C->>RS: Response
    RS-->>V: Set or delete beta_bucket and beta_tests. This runs after the cache, so the cache never stores them
```

The functions are TypeScript in [`edge_lambdas/cloudfront_functions`](./edge_lambdas/cloudfront_functions), compiled to the JavaScript the CloudFront runtime supports. Their tests are in [`edge_lambdas/src/beta_tests.test.ts`](./edge_lambdas/src/beta_tests.test.ts) and run against the compiled output with the Lambda tests.

Terraform ([`beta_tests.tf`](./beta_tests.tf)) creates the functions and their stores and attaches them, and ignores their code. On main, CI compiles the functions and uploads them to S3. The deployment pipeline then deploys them to stage and then prod. For each function it uploads the code, runs it against the events in [`test-events`](./edge_lambdas/cloudfront_functions/test-events) and publishes it only if they all pass. On stage it then waits for the new version to be live and checks that a consenting visitor is assigned to the canary test in the stage store. Prod has no canary, so the prod check only waits for the new version and checks that a visitor without consent gets no beta test cookie.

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

## WAF IP Set Updaters

Automated Lambda functions that keep the WAF IP allowlists up to date. See [`ip-updaters/README.md`](./ip-updaters/README.md) for a full description, manual run instructions, and troubleshooting.
