# Toggles

We use toggles across our services to be able to release features to
different cohorts of people and stakeholders safely and incrementally.

"Toggles" is the umbrella term for all the different categories below.

There is [a great article by Martin Fowler][martin-fowler-feature-toggles] on the subject.

## Categories

We currently use four categories of toggles:

### 1. Feature flags

Feature flags control the visibility of features. They have a `defaultValue` (true/false)
that determines whether the feature is on or off for the public.

Types of feature flag:

- **Experimental** — used to release a feature early, generally internally, while it's being developed.
- **Permanent** — used to make certain features available to people, but generally turned off for the public (e.g. an API toolbar).
- **Stage** — only applied on the staging environment.

You can override a feature flag for your own browser, including turning an experimental one off once it's public. See [Overriding toggles for yourself](#overriding-toggles-for-yourself).

To add a new feature flag:

- Go to `toggles/webapp/toggles.ts`.
- Add a new entry to the `featureFlags` array with `initialValue: false`.
- Log in to AWS and run `yarn deploy`. This will make it available on the [toggles dashboard](https://dash.wellcomecollection.org/toggles/).
- If required, create a PR. Ensure you merge your code in `main`.
- Let internal users know they can turn this feature on via the [toggles dashboard](https://dash.wellcomecollection.org/toggles/).
- Iterate!
- Once you're happy with releasing the feature publicly, run `yarn setDefaultValueFor --{toggle_id}=true`.
- If anything goes wrong, you can run `yarn setDefaultValueFor --{toggle_id}=false`.
- Once you're completely happy with it, remove the toggle from the code.

### 2. Phased flags

Phased flags are for a feature that's genuinely shipping in stages, rather than as a single on/off release. Instead of a `defaultValue`, a phased flag has an ordered list of `phases`, named Phase 1, Phase 2, Phase 3 and so on. Selecting a phase always shows that phase's work plus everything from the phases before it — there's no way to show a later phase while hiding an earlier one.

Use a phased flag instead of two (or more) feature flags combined by hand in code. For example, `archiveCollection` and `archiveShortDescriptions` used to be two separate feature flags, and the code that read them combined the two with an explicit `&&` because one was only ever meant to be on together with the other. `archiveCollectionPhases` replaced that pair with a single ordered dial: Phase 1 (what `archiveCollection` did) then Phase 2 (what `archiveShortDescriptions` added). It's since been removed, both phases being public.

A new phase's id is `phase1`, `phase2` and so on, with the label `Phase 1`, `Phase 2` and so on. Two flags from before this convention keep their old ids (`mvp`, `categoryPages`, `subCategoryPages`), because those ids are in cookies, links and code, but their labels follow it too.

Each phase can carry its own short (~20 word) `description` of what that specific phase adds, shown in the dashboard for whichever phase is currently selected. Anything longer belongs in the flag's `documentationLink`, same as for feature flags.

`defaultPhase` (what's actually public) only exists on the _published_ shape (`PublishedPhasedFlag` in `toggles/webapp/index.ts`), not on the authored `PhasedFlagDefinition` in `toggles.ts` — a new phased flag starts with nothing public, the same starting point a feature flag gets from `initialValue: false`, so there's nothing to set until a phase actually ships. The exception is a feature whose earlier phases already shipped behind a boolean flag: give the definition an `initialPhase` and the flag is born with that phase public, so replacing the boolean doesn't take the live feature away. Like `initialValue`, it's only read the first time the flag is published.

To add a new phased flag:

- Go to `toggles/webapp/toggles.ts`.
- Add a new entry to the `phasedFlags` array, with an ordered `phases` list (ids `phase1`, `phase2`, ... and labels `Phase 1`, `Phase 2`, ...).
- Log in to AWS and run `yarn deploy`. This will make it available on the [toggles dashboard](https://dash.wellcomecollection.org/toggles/).
- Iterate! Preview a phase by overriding it via the dashboard cookie, same as a feature flag.
- Once you're happy making a phase public, run `yarn setDefaultValueFor --{toggle_id}={phase_id}`, e.g. `yarn setDefaultValueFor --imageSidebarPhases=phase2`.
- If anything goes wrong, run `yarn setDefaultValueFor --{toggle_id}=null` to make nothing public again.
- Once a phase has been public for a while and nothing's gone wrong, delete the code that checks for it — that part of the feature is now permanent — and remove that phase from the list.
- Once every phase has shipped this way, remove the phased flag from the code entirely.

As with feature flags, the dashboard toggle only sets your own preview cookie — it never changes what's actually public. `defaultPhase` only ever changes via `yarn setDefaultValueFor`.

### 3. Modes

Modes are like a feature flag, but instead of picking on/off, you pick one option from a fixed list — e.g. which kiosk device this browser represents (`kioskMode`), or which catalogue pipeline to query (`cataloguePipeline`). Unlike a phased flag, a mode's options aren't ordered: picking one option tells you nothing about the others, they're just different configurations a browser can be in, not stages of one thing.

Modes have no `defaultValue` — with no cookie set, a mode is simply inactive (`null`).

To add a new mode:

- Go to `toggles/webapp/toggles.ts`.
- Add a new entry to the `modes` array with its `options`.
- Log in to AWS and run `yarn deploy`. This will make it available on the [toggles dashboard](https://dash.wellcomecollection.org/toggles/).

### 4. Beta tests

A beta test shows a feature to a fixed share of the visitors who have accepted analytics cookies, then ends with a decision to release it or roll it back. The design is [RFC 094](https://github.com/wellcomecollection/docs/tree/main/rfcs/094-beta-tests). Two small programs that run at CloudFront, the request and response functions in [`cache/`](../cache#beta-test-functions), decide who is in a test, before the page comes from the cache. They read the list of running tests from a KeyValueStore, a small database CloudFront provides. For a visitor in a test's variant, the function sets the test's flag on the request, so the webapp reads it like any other flag value. The test's own `toggle_{id}` cookie is only a staff preview.

Some words used below:

- Variant: the new version a test shows.
- Control: the current version, shown to the rest of a test's visitors for comparison.
- Ramp: starting a test at a lower enrolment, then raising it to the planned one.
- Canary: a test on stage that changes nothing, so a check can confirm visitors are being assigned.
- ETag: S3's version tag for a file. A write that sends it (If-Match) fails if someone else has written since it was read.
- Invalidate: tell CloudFront to drop its cached copy of a file, so visitors get the new one.

To add a test, add an entry to `toggles/webapp/tests.ts` and run `yarn deploy`. The test is then ready: nobody is in it yet, but you can preview it. Each entry has:

- `paths`: the pages it applies to, and the pages under them. `/works` covers every work page. `/` covers only the home page.
- `enrolment`: the percentage of visitors who have accepted analytics cookies who are in the test.
- `split`: the percentage of those visitors who get the new version (the variant). The rest get the current version (the control).
- `flag` and `value`, if the new version is a feature flag turned on or a phase of a phased flag. Visitors in the variant then get that value.

`enrolment` and `split` can't be edited in `tests.ts` while the test runs.

Your own choice for a flag, set on the dashboard or with a `?toggle=` link (for example `toggle_imageSidebarPhases=phase3`), wins over any test on that flag, and you aren't assigned or counted in its results while you have it. To see a running test's versions as the test shows them, use `https://wellcomecollection.org/?toggle=ID` for the variant, `?toggle=ID:false` for the control, and `?toggle=ID:reset` to clear it. That isn't counted either. [Which value applies](#which-value-applies) sets out how these and your other choices combine.

Two checks stop a test becoming pointless. `startTest` refuses if the variant's value is already public, and `setDefaultValueFor` refuses to make a phase public that's beyond a running test's variant. If you need to do the second, finish the test first. `startTest` also refuses if another test on the same flag is running on the same environment, as only one beta test can run on a flag at a time there.

The functions are only attached on stage until wellcomecollection/wellcomecollection.org#13954, so a test started with `--env=prod` is recorded but assigns nobody before then.

Start and finish a test from `toggles/webapp`. Each command takes `--env=stage` or `--env=prod` and takes effect in about a minute, with no deploy.

```
yarn startTest --id=newTags --env=prod [--ramp=5]
yarn rampTest --id=newTags --env=prod
yarn changeTest --id=newTags --env=prod --enrolment=10 --reason="Limit new joiners while we check a bug report"
yarn finishTest --id=newTags --env=prod --decision=ship|drop|revise
yarn showTests [--all]
```

- `--ramp` starts the test at a lower enrolment, to catch a broken variant while few visitors have it, and `rampTest` moves it to the planned enrolment.
- `changeTest` is for exceptions, and needs a reason. It only affects visitors who haven't joined yet, as anyone already in keeps their group, so lowering enrolment doesn't take a broken variant away from people who have it.
- `finishTest` stops the test, so nobody is assigned any more and everyone gets what is public. `--decision` records what you decided: `ship` (release it), `drop` (don't release it) or `revise` (try a changed version as a new test). Finishing with `drop` is also the quick way to roll back a broken variant.
- `showTests` lists the tests that haven't finished, with their state and what each store holds, and how far through its planned duration a running test is. `--all` includes finished tests. It also says if the prod store differs from what `tests.json` says is running, which a failed write or a hand edit would cause, and running the last prod command again puts it right.

On prod, each command makes three changes, in this order:

1. Records the change in [`tests.json`](https://toggles.wellcomecollection.org/tests.json), the public record of every test.
2. Updates the list of unfinished tests in `toggles.json`.
3. Writes the running tests to the store.

If one fails, run the same command again. It only redoes the steps that didn't happen.

Stage keeps no record, and only its store changes. The stage store holds a canary, a test that changes nothing on any page, so a check on stage can confirm that visitors are being assigned. It also holds any test you start there with `--env=stage`, and `finishTest --env=stage` clears that test again.

What deploying and starting a test do on prod. How the functions then assign visitors is in the [cache README](../cache/README.md#beta-test-functions).

```mermaid
sequenceDiagram
    actor D as Developer
    participant TJ as tests.json
    participant TG as toggles.json
    participant KVS as Prod KeyValueStore
    participant RQ as Request function
    D->>D: yarn deploy
    D->>TJ: Publish the new test as ready (If-Match)
    D->>TG: List it as ready (If-Match)
    D->>D: yarn startTest --id=newTags --env=prod
    D->>TG: Read, with ETag
    D->>KVS: Read tests key, with ETag
    D->>TJ: Read, with ETag
    Note over D,KVS: Each write fails if someone wrote since the read. tests.json is read last, so a run that finds its change already recorded can't write an older state back. A repeat run only redoes the writes that didn't happen.
    D->>TJ: Record the change (If-Match), then invalidate
    D->>TG: Update the unfinished tests (If-Match), then invalidate
    D->>KVS: Write the running tests (If-Match)
    Note over KVS,RQ: About a minute to reach every edge
    RQ->>KVS: Next request reads the new tests
    Note over D,KVS: On stage, only the stage store is written, and it keeps the canary
```

Pages report the visitor's running tests to GA in the `toggles` dataLayer value, as `id.vVERSION.COHORT` joined by commas (`newTags.v2.variant,searchFilters.v1.outside`), for the tests that cover the page. It's worked out in the browser from the `beta_tests` cookie, set again on each client-side navigation, and leaves out a test you preview with your own cookie, and kiosks. On a page no test covers the value is `undefined`.

To ask a test's variant for feedback, target a Hotjar survey at the `beta_<testId>_variant` event. Pages send it to anyone in, or previewing, the variant of a test that covers the page, and send `site_survey` to everyone else, which the site-wide survey targets. Kiosks get neither, so no survey shows on them. Hotjar ignores a survey's URL rules once it targets an event, so the pages the site-wide survey is left off are listed in [`hotjar-survey-event.ts`](../common/services/app/analytics-scripts/hotjar-survey-event.ts).

`yarn deploy` refuses to run if the definition of a ready or running test has been deleted, if a running test's percentages, paths, flag or value have changed, or if a finished test's definition has changed beyond its title, description and links. A finished test stays finished, so test a revised feature as a new test with a new id. Its definition can stay in `tests.ts` until the code that reads it is removed.

## Overriding toggles for yourself

Any toggle can be overridden in your own browser with a `toggle_{toggle_id}` cookie. Set it from the [dashboard](https://dash.wellcomecollection.org/toggles/), the on-site toggle widget, or a [`?toggle=` link](#preset-links). It never changes what the public sees. When more than one thing sets a toggle, [Which value applies](#which-value-applies) says which wins.

The dashboard and the site share these cookies on `*.wellcomecollection.org`. Cookies belong to a domain, so one set on `localhost` isn't seen by the deployed dashboard or site, and the reverse.

| Toggle      | Cookie value                                | No cookie, or anything else |
| ----------- | ------------------------------------------- | --------------------------- |
| Phased flag | A phase id, or `off` once a phase is public | The public phase            |
| Mode        | An option id                                | Inactive                    |
| Beta test   | `true` (variant) or `false` (control)       | Your group in the test      |

Feature flags depend on their type and on whether they're public (`defaultValue: true`). What you see for each cookie value:

| Feature flag                                             | `true` | `off`                                        | `false` or no cookie |
| -------------------------------------------------------- | ------ | -------------------------------------------- | -------------------- |
| Experimental, not public                                 | On     | Off                                          | Off                  |
| Experimental, public                                     | On     | Off, the version from before it was released | On                   |
| Permanent or stage, not public                           | On     | Ignored, so off                              | Off                  |
| Permanent or stage, public (e.g. `aggregationsInSearch`) | On     | Ignored, so on                               | On                   |

- `off` only works on experimental feature flags, so a public permanent or stage flag can't be turned off for yourself.
- `off` on a phased flag works once a phase is public, and shows the version from before its first phase. While nothing is public it's ignored, as it would hold you on the old version after release.
- `false` means no preference, so the public value applies. Older versions of the dashboard wrote it when you switched a flag off, which is why it's still accepted.
- Resetting deletes the cookie, so you'll follow any later change to the public value.

### Which value applies

A toggle can be set in several places at once. On a page, a feature flag or phased flag takes the first of these that applies:

1. `?toggleOverride=` on the URL, for that page load only. Nothing is saved.
2. `?toggle=` on the URL, for that page load, and saved as your cookie for later ones.
3. A beta test preview, a `toggle_{test_id}` cookie of `true`, on the test's pages. It gives the test's new version.
4. Your own `toggle_{toggle_id}` cookie, from the dashboard, the toggle widget or an earlier `?toggle=` link.
5. A running beta test, on its pages, if you're in its variant.
6. The public value. Stage flags are always off outside stage.

A preview of `false` sets nothing itself, so you get 4 or 6. Modes work the same way, without 3 and 5. Steps 3 and 5 happen at CloudFront, before the page is fetched, so the site only sees the flag's cookie (see [the beta test functions](../cache#beta-test-functions)). CloudFront reads a `?toggle=` link as well as your cookies, so a link for a test or a flag works from the page it opens.

Your choices also decide whether you're counted in a beta test's results. You aren't counted while you have a preview cookie for the test or your own cookie for its flag, or with `betaTestsExempt` on, on a kiosk, or without analytics consent. A few edge cases:

- Any cookie for the flag keeps you out of its tests, even a value the site ignores, such as an old `false`. You then see the public value.
- `?toggleOverride=` only changes what that page shows. It doesn't change your group or whether you're counted.

## Accessing toggles in code

Client-side, use the following hooks:

- `useFeatureFlags()` — returns feature flag values
- `usePhasedFlags()` — returns each phased flag's current phase, bundled with its ordered phase list
- `useModes()` — returns mode values (the selected option id, or `null` if inactive)

Combine `usePhasedFlags()` with `phaseIsAtLeast()` (from `@weco/toggles`) rather than comparing the phase id directly, since a later phase should always satisfy an earlier check:

```typescript
const { imageSidebarPhases } = usePhasedFlags();
if (phaseIsAtLeast(imageSidebarPhases, 'phase2')) {
  // Phase 2 (and everything from Phase 1) is showing
}
```

These are exported from `@weco/common/server-data/Context`.

Server-side, the toggles JSON is fetched from S3 and merged with the user's cookies
automatically as part of the server data pipeline. In `getServerSideProps`, access
toggle values via `serverData.toggles`:

```typescript
if (serverData.toggles.someFeatureFlag.value) {
  // feature is enabled
}
```

The `serverData.toggles` object is also passed to services that need it
(e.g. catalogue API clients).

**Note for local development:** server-side toggle resolution
(`common/server-data/toggles.ts`) validates toggle cookies against the deployed
[toggles JSON](https://toggles.wellcomecollection.org/toggles.json), even when the
webapp is running locally. A toggle that only exists in `toggles/webapp/toggles.ts`
will not resolve from its cookie until the toggles package has been deployed with
`yarn deploy`.

## Deployment

The toggles are compiled from [TypeScript](./webapp/toggles.ts) to JSON, stored in an [S3 bucket](./terraform/main.tf)
and served via the [toggles dashboard](https://dash.wellcomecollection.org/toggles/).

Deployment happens in the [webapp directory](./webapp)

To deploy your toggles:

```
yarn deploy
```

This will add, remove or update all toggle properties, but leave their `defaultValues` untouched. This
is to ensure if you have turned off a toggle in an emergency, when a deploy happens, it is not overridden.

You can change a toggle's `defaultValue` via:

```
yarn setDefaultValueFor --{toggle_id}=true
```

## Preset links

Query params let you turn toggles on and off from a link, e.g. when sharing a feature with other teams. They cover every kind of toggle. There are two sets of links: ones on the website, for sharing with someone, and ones on the dashboard, for checking or resetting your own.

### Sharing a toggle: website links

When sharing a toggle with someone, use a `?toggle=` link on the website. It works on any page, so it can take people straight to the page you want them to look at, and one link can set several toggles. The cookies it saves last an hour, so a link handed out in user testing wears off by itself. They have the same names as the ones the dashboard writes, so they can also be reset from the dashboard, and opening a link replaces a dashboard choice for the same toggle. To keep a toggle on for longer, set it on the dashboard, where it lasts a year.

The links below use the home page, but the `?toggle=` part works on any page, e.g. `https://wellcomecollection.org/search/images?toggle={toggle_id}`. Copy a whole link and swap in the ids:

| Toggle                                              | Set                                                             | Reset                                                      |
| --------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------- |
| Feature flag                                        | `https://wellcomecollection.org/?toggle={toggle_id}`            | `https://wellcomecollection.org/?toggle={toggle_id}:reset` |
| Feature flag, off for you (experimental flags only) | `https://wellcomecollection.org/?toggle={toggle_id}:off`        | `https://wellcomecollection.org/?toggle={toggle_id}:reset` |
| Phased flag                                         | `https://wellcomecollection.org/?toggle={toggle_id}:{phase_id}` | `https://wellcomecollection.org/?toggle={toggle_id}:reset` |
| Phased flag, off for you (once a phase is public)   | `https://wellcomecollection.org/?toggle={toggle_id}:off`        | `https://wellcomecollection.org/?toggle={toggle_id}:reset` |
| Mode                                                | `https://wellcomecollection.org/?toggle={mode_id}:{option_id}`  | `https://wellcomecollection.org/?toggle={mode_id}:reset`   |
| Beta test preview (variant)                         | `https://wellcomecollection.org/?toggle={test_id}`              | `https://wellcomecollection.org/?toggle={test_id}:reset`   |
| Beta test preview (control)                         | `https://wellcomecollection.org/?toggle={test_id}:false`        | `https://wellcomecollection.org/?toggle={test_id}:reset`   |

- Combine them with commas, e.g. `https://wellcomecollection.org/?toggle={toggle_id},{toggle_id}:{phase_id},{mode_id}:{option_id}`
- `:off` only works on experimental feature flags, and on phased flags once a phase is public. On any other toggle it's ignored, like any other invalid value
- Kiosk mode grants analytics and marketing consent, so it can only be set or reset from the dashboard
- `:reset` deletes the cookie rather than saving the current public value, so you'll also follow any later change to it
- Anything invalid (an unknown id or phase, or a typo) is silently ignored, so if a link doesn't seem to work, check the spelling against the dashboard
- Because `reset` has this special meaning, it can't be used as a phase or mode option id - `yarn tsc` fails if one is added
- To preview a toggle state for a single page load without saving a cookie, use `?toggleOverride={id}:{value}` instead (e.g. `?toggleOverride=imageSidebarPhases:phase2`)
- The dashboard's link icon next to each flag copies these links ready-made. [Sharing a preview of a new feature in user testing](../docs/user-testing-toggle-links.md) explains them for researchers

### Checking or resetting your own toggles: dashboard links

The dashboard links show a confirmation (or an error for a typo) along with all your current toggle states. They're also what the dashboard's copy-link buttons generate for feature flags and modes.

Copy a whole link and swap in the ids:

| Toggle                                            | Set                                                                                           | Reset                                                                                                                   |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Feature flag                                      | `https://dash.wellcomecollection.org/toggles/?enableToggle={toggle_id}`                       | `https://dash.wellcomecollection.org/toggles/?disableToggle={toggle_id}` (back to its default value)                    |
| Phased flag                                       | `https://dash.wellcomecollection.org/toggles/?enableToggle={toggle_id}&phaseValue={phase_id}` | `https://dash.wellcomecollection.org/toggles/?disableToggle={toggle_id}` (back to the public phase)                     |
| Phased flag, off for you (once a phase is public) | `https://dash.wellcomecollection.org/toggles/?enableToggle={toggle_id}&phaseValue=off`        | `https://dash.wellcomecollection.org/toggles/?disableToggle={toggle_id}` (back to the public phase)                     |
| Mode                                              | `https://dash.wellcomecollection.org/toggles/?enableMode={mode_id}&modeValue={option_id}`     | `https://dash.wellcomecollection.org/toggles/?disableMode={mode_id}`                                                    |
| Everything                                        |                                                                                               | `https://dash.wellcomecollection.org/toggles/?resetToggles` (feature flags, phased flags and modes) |

A test preview set with a `?toggle=` link isn't listed on the page, so reset won't clear it. Use `?toggle=ID:reset` on the website, or "Remove all existing and former toggles" on the page.

There's no dashboard link for turning an experimental feature flag off for yourself - use the website link or the dashboard's switch.

## Useful links

- ["Feature Toggles (aka Feature Flags)" - by Martin Fowler][martin-fowler-feature-toggles]
- [Toggles Dashboard](https://dash.wellcomecollection.org/toggles)
- [Toggles JSON](https://toggles.wellcomecollection.org/toggles.json)

[martin-fowler-feature-toggles]: https://martinfowler.com/articles/feature-toggles.html
