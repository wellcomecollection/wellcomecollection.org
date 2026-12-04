import type { BetaTestDefinition } from '@weco/toggles/tests';

// The stage canary's test id, which no definition can use. Matches
// cache/beta_tests.tf.
export const STAGE_CANARY_ID = 'betaTestsCanary';

export type BetaTestState = 'ready' | 'running' | 'finished';
export const DECISIONS = ['ship', 'drop', 'revise'] as const;
export type BetaTestDecision = (typeof DECISIONS)[number];

export type Percentages = { version: number; enrolment: number; split: number };

export type HistoryEntry =
  | { at: string; change: 'added' }
  | ({
      at: string;
      change: 'started' | 'ramped' | 'changed';
      reason?: string;
    } & Percentages)
  | { at: string; change: 'finished'; decision: BetaTestDecision };

// One test in tests.json, the public record of every test. It doesn't say
// who made a change.
export type PublishedBetaTest = BetaTestDefinition & {
  state: BetaTestState;
  // What the store holds, while the test is running
  running: Percentages | null;
  decision: BetaTestDecision | null;
  history: HistoryEntry[];
};

export type TestsFile = { tests: PublishedBetaTest[] };

// What toggles.json lists for each test that hasn't finished, so the webapp
// accepts its cookie. A start changes the state, and so toggles.json's ETag,
// which setDefaultValueFor's conditional write relies on.
export type ListedBetaTest = {
  id: string;
  title: string;
  paths: string[];
  state: 'ready' | 'running';
};

const ID_PATTERN = /^[A-Za-z0-9_-]+$/;
// The fields a running test's store entry is built from, which can't change
// while it runs
const FIXED_WHILE_RUNNING = [
  'enrolment',
  'split',
  'paths',
  'flag',
  'value',
] as const;
// What can still be corrected once a test has finished. The rest, including
// its goal, stays as it was when the result was read.
const EDITABLE_ONCE_FINISHED = [
  'title',
  'description',
  'documentationLink',
  'dashboardLink',
];

type FlagsInfo = {
  featureFlags: readonly { id: string }[];
  phasedFlags: readonly { id: string; phases: readonly { id: string }[] }[];
};

export const isPercentage = (n: number, min: number, max: number) =>
  Number.isInteger(n) && n >= min && n <= max;

export function validateDefinitions(
  definitions: readonly BetaTestDefinition[],
  flags: FlagsInfo
): void {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const test of definitions) {
    if (!ID_PATTERN.test(test.id)) {
      problems.push(`${test.id}: an id can only use letters, numbers, - and _`);
    }
    if (seen.has(test.id)) problems.push(`${test.id}: defined twice`);
    if (test.id === STAGE_CANARY_ID) {
      problems.push(`${test.id}: kept for the stage canary`);
    }
    seen.add(test.id);
    if (!isPercentage(test.enrolment, 1, 100)) {
      problems.push(`${test.id}: enrolment must be a whole number, 1 to 100`);
    }
    if (!isPercentage(test.split, 1, 99)) {
      problems.push(`${test.id}: split must be a whole number, 1 to 99`);
    }
    // The function matches a path or anything below it, so '/works/' would
    // match nothing, and '/' is the home page only
    const isValidPath = (p: string) =>
      p === '/' || (p.startsWith('/') && !p.endsWith('/'));
    if (test.paths.length === 0 || !test.paths.every(isValidPath)) {
      problems.push(
        `${test.id}: paths must be one or more paths from /, with no / at the end`
      );
    }
    for (const field of [
      'plannedDurationDays',
      'plannedSamplePerVersion',
    ] as const) {
      const planned = test[field];
      if (
        planned !== undefined &&
        !(Number.isInteger(planned) && planned >= 1)
      ) {
        problems.push(`${test.id}: ${field} must be a whole number, 1 or more`);
      }
    }
    if ((test.flag === undefined) !== (test.value === undefined)) {
      problems.push(`${test.id}: flag and value are set together`);
    } else if (test.flag !== undefined) {
      const featureFlag = flags.featureFlags.find(f => f.id === test.flag);
      const phasedFlag = flags.phasedFlags.find(f => f.id === test.flag);
      const isValid =
        (featureFlag && test.value === 'true') ||
        (phasedFlag && phasedFlag.phases.some(p => p.id === test.value));
      if (!isValid) {
        problems.push(
          `${test.id}: "${test.value}" isn't a value of a feature flag or phased flag called ${test.flag}`
        );
      }
    }
  }
  if (problems.length > 0) {
    throw new Error(
      `Some beta test definitions aren't valid:\n${problems.join('\n')}`
    );
  }
}

export const sameValue = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

// Compares definitions whatever order their keys were written in
const sameDefinition = (a: object, b: object) =>
  sameValue(Object.entries(a).sort(), Object.entries(b).sort());

const withoutEditable = (definition: object) =>
  Object.fromEntries(
    Object.entries(definition).filter(
      ([field]) => !EDITABLE_ONCE_FINISHED.includes(field)
    )
  );

/**
 * Throws if a finished test's id is used by a flag or mode, which would share
 * its toggle_ cookie.
 */
export function checkFinishedIdsFree(
  file: TestsFile,
  otherIds: readonly string[]
): void {
  const clashes = file.tests
    .filter(t => t.state === 'finished' && otherIds.includes(t.id))
    .map(t => t.id);
  if (clashes.length > 0) {
    throw new Error(
      `${clashes.join(', ')} belonged to a finished beta test. Use another id.`
    );
  }
}

/**
 * The tests.json `yarn deploy` publishes: new definitions are added as ready,
 * and the others take their definition from tests.ts. Throws if a ready or
 * running test has been deleted, a running test's percentages, paths, flag or
 * value have changed, or a finished test's definition has changed beyond its
 * title, description and links.
 */
export function withDefinitions(
  file: TestsFile,
  definitions: readonly BetaTestDefinition[],
  now: string
): TestsFile {
  const problems: string[] = [];

  for (const published of file.tests) {
    const isDefined = definitions.some(d => d.id === published.id);
    if (published.state !== 'finished' && !isDefined) {
      problems.push(
        `${published.id} is ${published.state}. Finish it with yarn finishTest before deleting its definition.`
      );
    }
  }

  const updated = file.tests.map(published => {
    const definition = definitions.find(d => d.id === published.id);
    if (!definition) return published;

    if (published.state === 'running') {
      const changed = FIXED_WHILE_RUNNING.filter(
        field => !sameValue(definition[field], published[field])
      );
      if (changed.length > 0) {
        problems.push(
          `${published.id} is running, so its ${changed.join(', ')} can't change. Finish it and start a new test instead.`
        );
      }
    }

    const { state, running, decision, history, ...publishedDefinition } =
      published;

    // An edited goal or setup would read as a new test under the old id
    if (
      state === 'finished' &&
      !sameDefinition(
        withoutEditable(definition),
        withoutEditable(publishedDefinition)
      )
    ) {
      problems.push(
        `${published.id} has finished, so only its ${EDITABLE_ONCE_FINISHED.join(', ')} can change. Give a revised test a new id.`
      );
    }

    return { ...definition, state, running, decision, history };
  });

  if (problems.length > 0) throw new Error(problems.join('\n'));

  const added: PublishedBetaTest[] = definitions
    .filter(d => !file.tests.some(t => t.id === d.id))
    .map(definition => ({
      ...definition,
      state: 'ready',
      running: null,
      decision: null,
      history: [{ at: now, change: 'added' }],
    }));

  return { tests: [...updated, ...added] };
}

export const listedTests = (file: TestsFile): ListedBetaTest[] =>
  file.tests.flatMap(({ id, title, paths, state }) =>
    state === 'finished' ? [] : [{ id, title, paths: [...paths], state }]
  );
