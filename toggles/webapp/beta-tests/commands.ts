import type { TogglesResp } from '@weco/toggles';
import type { Environment, Store } from '@weco/toggles/kvs';
import type { TestsObject } from '@weco/toggles/s3-utils';

import {
  listedTests,
  PublishedBetaTest,
  sameValue,
  TestsFile,
} from './definitions';
import { checkFlagFree, checkVariantAhead } from './flags';
import {
  applyCommand,
  applyStageCommand,
  CommandInput,
  DAY_MS,
  dueDate,
  reachedPlanAt,
} from './state';
import {
  checkGaLength,
  checkStoreValue,
  prodStoreValue,
  StoreEntry,
  withStageCanary,
} from './store';

export type CommandDeps = {
  getTests: () => Promise<TestsObject>;
  putTests: (tests: TestsObject) => Promise<void>;
  // Reports a failure rather than throwing
  invalidateTests: () => Promise<void>;
  getToggles: () => Promise<{ toggles: TogglesResp; etag: string | undefined }>;
  // Fails if toggles.json has changed since it was read
  putToggles: (toggles: TogglesResp, etag: string | undefined) => Promise<void>;
  // Reports a failure rather than throwing
  invalidateToggles: () => Promise<void>;
  openStore: (env: Environment) => Promise<Store>;
  log: (message: string) => void;
};

/**
 * On prod: records the change in tests.json, then lists the unfinished tests
 * in toggles.json, then writes the running tests to the store. Each write is
 * skipped if it has already been made, so running the command again after a
 * failure repairs the writes that didn't happen.
 */
async function runOnProd(deps: CommandDeps, input: CommandInput, now: string) {
  // tests.json last: if another command writes after this one has read it,
  // that command's toggles.json and store writes come later still, so the
  // writes below fail instead of putting back an older state
  const { toggles, etag: togglesEtag } = await deps.getToggles();
  const store = await deps.openStore('prod');
  const stored = await store.read();
  const { file, etag } = await deps.getTests();
  const updated = applyCommand(file, input, now);
  const entries = prodStoreValue(updated);

  if (input.command === 'start') {
    const started = entries.find(e => e.id === input.id) as StoreEntry;
    if (updated !== file) {
      checkFlagFree(
        started,
        file.tests.filter(t => t.state === 'running'),
        'prod'
      );
      checkGaLength(started, prodStoreValue(file));
    }

    // Not only on the first start: if a start was recorded but the store write
    // failed, the flag may have gone public since, so a repeat run checks again
    checkVariantAhead(started, toggles);
  }
  checkStoreValue(entries);

  if (updated !== file) {
    await deps.putTests({ file: updated, etag });
    deps.log('Recorded in tests.json');
  } else {
    deps.log('tests.json already has this change');
  }

  // Every run, so a repeat run retries an invalidation that failed
  await deps.invalidateTests();

  // A start changes a test's state in this list, so a setDefaultValueFor
  // that read toggles.json before it fails its write
  const listed = listedTests(updated);
  if (!sameValue(toggles.tests, listed)) {
    await deps.putToggles({ ...toggles, tests: listed }, togglesEtag);
    deps.log('Updated the tests in toggles.json');
  }

  // Every run, so a repeat run retries an invalidation that failed
  await deps.invalidateToggles();

  if (!sameValue(stored.entries, entries)) {
    await store.write(entries, stored.etag);
    deps.log(
      'Updated the prod store. Visitors see the change in about a minute.'
    );
  } else {
    deps.log('The prod store already has this change');
  }
}

/** Stage keeps no record: only its store changes, and it keeps the canary. */
async function runOnStage(deps: CommandDeps, input: CommandInput) {
  const { file } = await deps.getTests();
  const test = file.tests.find(t => t.id === input.id);
  if (!test) {
    throw new Error(
      `${input.id} isn't in tests.json. Define it in tests.ts and run yarn deploy first.`
    );
  }

  const store = await deps.openStore('stage');
  const { entries: current, etag } = await store.read();
  const isStart = input.command === 'start';
  const isInStageStore = current.some(e => e.id === test.id);

  // A repeat start leaves the store as it is, so only a new start needs the check
  if (isStart && !isInStageStore) {
    checkVariantAhead(test, (await deps.getToggles()).toggles);
  }
  const entries = withStageCanary(applyStageCommand(current, test, input));

  // After applyStageCommand, so a finished test says so instead
  if (isStart && !isInStageStore) checkFlagFree(test, current, 'stage');
  checkStoreValue(entries);

  if (!sameValue(current, entries)) {
    await store.write(entries, etag);
    deps.log(
      'Updated the stage store. Visitors see the change in about a minute.'
    );
  } else {
    deps.log('The stage store already has this change');
  }
}

export async function runCommand(
  deps: CommandDeps,
  env: Environment,
  input: CommandInput,
  now: string
): Promise<void> {
  if (env === 'prod') await runOnProd(deps, input, now);
  else await runOnStage(deps, input);
}

const describeEntry = (entry: StoreEntry | undefined) =>
  entry
    ? `v${entry.version}, ${entry.enrolment}% enrolled, ${entry.split}% of them in the variant`
    : 'off';

// For a running test with a planned duration, how far through it is
function describeDuration(test: PublishedBetaTest, now: Date): string | null {
  if (test.state !== 'running' || test.plannedDurationDays === undefined) {
    return null;
  }
  const from = reachedPlanAt(test);
  const due = dueDate(test);
  if (!from || !due) {
    return `  ${test.plannedDurationDays} days once ramped to the planned enrolment`;
  }
  const day = Math.floor((now.getTime() - Date.parse(from)) / DAY_MS) + 1;
  const dueOn = due.toISOString().slice(0, 10);
  return day > test.plannedDurationDays
    ? `  overdue: planned for ${test.plannedDurationDays} days, due to be read ${dueOn}`
    : `  day ${day} of ${test.plannedDurationDays}, due to be read ${dueOn}`;
}

/** One line per test, from tests.json and both stores. Finished tests are left out unless `all`. */
export function describeTests(
  file: TestsFile,
  prod: StoreEntry[],
  stage: StoreEntry[],
  now: Date,
  all = false
): string[] {
  const shown = all
    ? file.tests
    : file.tests.filter(test => test.state !== 'finished');
  const lines = shown.map(test => {
    const planned = `planned ${test.enrolment}% / ${test.split}%`;
    const state =
      test.state === 'finished'
        ? `finished, ${test.decision}`
        : `${test.state} (${planned})`;
    const duration = describeDuration(test, now);
    return [
      `${test.id}: ${state}`,
      ...(duration ? [duration] : []),
      `  prod:  ${describeEntry(prod.find(e => e.id === test.id))}`,
      `  stage: ${describeEntry(stage.find(e => e.id === test.id))}`,
    ].join('\n');
  });

  // An entry tests.json doesn't know about, other than the canary, means a
  // store has drifted from the record
  const known = new Set(['betaTestsCanary', ...file.tests.map(t => t.id)]);
  const unknown = new Set(
    [...prod, ...stage].map(e => e.id).filter(id => !known.has(id))
  );
  if (unknown.size > 0) {
    lines.push(`In a store but not in tests.json: ${[...unknown].join(', ')}`);
  }

  // The prod store should hold what tests.json says is running. A difference
  // means a write failed, or someone edited the store by hand.
  const expected = prodStoreValue(file);
  const drifted = file.tests
    .map(t => t.id)
    .filter(
      id =>
        !sameValue(
          expected.find(e => e.id === id),
          prod.find(e => e.id === id)
        )
    );
  if (drifted.length > 0) {
    lines.push(
      `The prod store differs from tests.json for ${drifted.join(', ')}. Run the last prod command again to put it right.`
    );
  }
  const hidden = file.tests.length - shown.length;
  if (hidden > 0) {
    lines.push(`${hidden} finished, not shown. --all shows them.`);
  }
  return lines.length > 0 ? lines : ['No tests in tests.json'];
}
