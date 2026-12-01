import type { BetaTestDefinition } from './tests';

export type BetaTestState = 'ready' | 'running' | 'finished';
export type BetaTestDecision = 'ship' | 'drop' | 'revise';
export const DECISIONS: readonly BetaTestDecision[] = [
  'ship',
  'drop',
  'revise',
];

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

// One entry in the "tests" key of a KeyValueStore, as the request function
// reads it (cache/edge_lambdas/cloudfront_functions/beta-tests-request.ts)
export type StoreEntry = {
  id: string;
  version: number;
  enrolment: number;
  split: number;
  paths: string[];
  flag?: string;
  value?: string;
};

// What toggles.json lists for each test that hasn't finished, so the webapp
// accepts its cookie. A start changes the state, and so toggles.json's ETag,
// which setDefaultValueFor's conditional write relies on.
export type ListedBetaTest = {
  id: string;
  title: string;
  paths: string[];
  state: 'ready' | 'running';
};

// Kept on the stage store so the stage check after each deploy can see
// assignment working. Matches cache/beta_tests.tf.
export const STAGE_CANARY: StoreEntry = {
  id: 'betaTestsCanary',
  version: 1,
  enrolment: 100,
  split: 50,
  paths: [],
};

// CloudFront's limit on a KeyValueStore value
export const STORE_VALUE_LIMIT = 1024;
// GA's limit on a parameter value, shared by the tests on a page
export const GA_VALUE_LIMIT = 100;
// What a test adds to the GA value besides its id: ".v999.variant,"
const GA_ENTRY_OVERHEAD = 14;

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

type FlagsInfo = {
  featureFlags: readonly { id: string }[];
  phasedFlags: readonly { id: string; phases: readonly { id: string }[] }[];
};

const isPercentage = (n: number, min: number, max: number) =>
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
    if (test.id === STAGE_CANARY.id) {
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
 * running test has been deleted, a finished test's id is reused, or a running
 * test's percentages, paths or flag have changed.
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
    if (!definition || published.state === 'finished') return published;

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

    const { state, running, decision, history } = published;
    return { ...definition, state, running, decision, history };
  });

  // A finished test's definition can wait to be deleted, but not be edited,
  // as that would read as a new test under the old id
  for (const definition of definitions) {
    const published = file.tests.find(t => t.id === definition.id);
    if (published?.state === 'finished') {
      const { state, running, decision, history, ...publishedDefinition } =
        published;
      if (!sameDefinition(definition, publishedDefinition)) {
        problems.push(
          `${definition.id} has finished, so its definition can't change. Delete it from tests.ts, or give a revised test a new id.`
        );
      }
    }
  }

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

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * When a running test reached its planned enrolment, which starts its
 * planned duration, or null if it hasn't yet. A safety ramp doesn't count.
 */
export function reachedPlanAt(test: PublishedBetaTest): string | null {
  const reached = test.history.find(
    entry =>
      entry.change !== 'added' &&
      entry.change !== 'finished' &&
      entry.enrolment === test.enrolment
  );
  return reached ? reached.at : null;
}

/** The date a test's result is due to be read, if it has a planned duration. */
export function dueDate(test: PublishedBetaTest): Date | null {
  const from = reachedPlanAt(test);
  if (!from || test.plannedDurationDays === undefined) return null;
  return new Date(Date.parse(from) + test.plannedDurationDays * DAY_MS);
}

type PublicFlags = {
  featureFlags: readonly { id: string; defaultValue: boolean }[];
  phasedFlags?: readonly {
    id: string;
    phases: readonly { id: string }[];
    defaultPhase: string | null;
  }[];
};

// A phase's place in its flag, with nothing public (null) below every phase
const phaseRank = (phases: readonly { id: string }[], phase: string | null) =>
  phases.findIndex(p => p.id === phase);

/**
 * Throws if a test's variant is no different from what the public already
 * gets, because its flag's public value has reached the variant's value.
 */
export function checkVariantAhead(
  test: { id: string; flag?: string; value?: string },
  flags: PublicFlags
): void {
  if (test.flag === undefined) return;
  const featureFlag = flags.featureFlags.find(f => f.id === test.flag);
  if (featureFlag?.defaultValue) {
    throw new Error(
      `${test.flag} is already public, so ${test.id}'s variant is the same as its control`
    );
  }
  const phasedFlag = flags.phasedFlags?.find(f => f.id === test.flag);
  if (
    phasedFlag &&
    phaseRank(phasedFlag.phases, test.value ?? null) <=
      phaseRank(phasedFlag.phases, phasedFlag.defaultPhase)
  ) {
    throw new Error(
      `${test.flag} is public at ${phasedFlag.defaultPhase}, so ${test.id}'s variant (${test.value}) is no newer than its control`
    );
  }
}

/**
 * Checks a new public value for a flag against the running tests that vary
 * it. Throws if it moves past a test's variant, which would hold that
 * variant's visitors back, and returns a note when it reaches the variant,
 * which leaves the test nothing to compare.
 */
export function checkPublicValue(
  file: TestsFile,
  flagId: string,
  newValue: string | null,
  phases?: readonly { id: string }[]
): string[] {
  return file.tests
    .filter(t => t.state === 'running' && t.flag === flagId)
    .flatMap(test => {
      if (
        phases &&
        phaseRank(phases, newValue) > phaseRank(phases, test.value ?? null)
      ) {
        throw new Error(
          `${test.id} is running with ${flagId}=${test.value} as its variant. Finish it with yarn finishTest before making a later phase public.`
        );
      }
      const reached = phases ? newValue === test.value : newValue === 'true';
      return reached
        ? [
            `${test.id}'s variant is now what everyone gets. Finish it with yarn finishTest.`,
          ]
        : [];
    });
}

export const listedTests = (file: TestsFile): ListedBetaTest[] =>
  file.tests
    .filter(t => t.state !== 'finished')
    .map(({ id, title, paths, state }) => ({
      id,
      title,
      paths: [...paths],
      state: state as ListedBetaTest['state'],
    }));

export const storeEntry = (
  test: BetaTestDefinition,
  percentages: Percentages
): StoreEntry => ({
  id: test.id,
  version: percentages.version,
  enrolment: percentages.enrolment,
  split: percentages.split,
  paths: [...test.paths],
  ...(test.flag !== undefined && { flag: test.flag, value: test.value }),
});

export const prodStoreValue = (file: TestsFile): StoreEntry[] =>
  file.tests.flatMap(t =>
    t.state === 'running' && t.running ? [storeEntry(t, t.running)] : []
  );

/** The canary first, then the stage entries, with no canary among them. */
export const withStageCanary = (entries: StoreEntry[]): StoreEntry[] => [
  STAGE_CANARY,
  ...entries.filter(e => e.id !== STAGE_CANARY.id),
];

export function checkStoreValue(entries: StoreEntry[]): void {
  const bytes = Buffer.byteLength(JSON.stringify(entries));
  if (bytes > STORE_VALUE_LIMIT) {
    throw new Error(
      `The running tests come to ${bytes} bytes, over the store's limit of ${STORE_VALUE_LIMIT}. Finish a test, or shorten some paths.`
    );
  }
}

const covers = (paths: readonly string[], page: string) =>
  paths.some(path => page === path || page.startsWith(`${path}/`));

/**
 * Throws if the tests that could be reported together on one page with `test`
 * would go over GA's limit on a parameter value. A page's tests are the ones
 * with a path at or above it, so the pages with the most tests are among the
 * test paths themselves.
 */
export function checkGaLength(test: StoreEntry, running: StoreEntry[]): void {
  const others = running.filter(r => r.id !== test.id);
  const pages = [...test.paths, ...others.flatMap(o => o.paths)].filter(page =>
    covers(test.paths, page)
  );
  for (const page of pages) {
    const together = [test, ...others.filter(o => covers(o.paths, page))];
    const length = together.reduce(
      (sum, t) => sum + t.id.length + GA_ENTRY_OVERHEAD,
      0
    );
    if (length > GA_VALUE_LIMIT) {
      throw new Error(
        `On ${page}, ${test.id} would be reported with ${together
          .slice(1)
          .map(t => t.id)
          .join(
            ', '
          )}, and together they could send ${length} characters to GA, over its limit of ${GA_VALUE_LIMIT}. Finish one of them, or use a shorter id.`
      );
    }
  }
}

export type CommandInput =
  | { command: 'start'; id: string; ramp?: number }
  | { command: 'ramp'; id: string }
  | {
      command: 'change';
      id: string;
      enrolment?: number;
      split?: number;
      reason: string;
    }
  | { command: 'finish'; id: string; decision: BetaTestDecision };

/**
 * The percentages a command moves a test to, from the ones it has now (null
 * if it isn't running). Returns `current` when the change has already been
 * made, so running a command again only repairs the writes after it.
 */
export function nextPercentages(
  test: BetaTestDefinition,
  current: Percentages | null,
  input: CommandInput
): Percentages | null {
  switch (input.command) {
    case 'start': {
      if (current) {
        if (input.ramp !== undefined && input.ramp !== current.enrolment) {
          throw new Error(
            `${test.id} is already running at ${current.enrolment}%. Use rampTest or changeTest to change it.`
          );
        }
        return current;
      }
      const enrolment = input.ramp ?? test.enrolment;
      if (
        input.ramp !== undefined &&
        !(isPercentage(input.ramp, 1, 100) && input.ramp < test.enrolment)
      ) {
        throw new Error(
          `--ramp must be a whole number below the planned enrolment of ${test.enrolment}`
        );
      }
      return { version: 1, enrolment, split: test.split };
    }
    case 'ramp': {
      if (!current) throw new Error(`${test.id} isn't running`);
      if (current.enrolment === test.enrolment) return current;
      return {
        version: current.version + 1,
        enrolment: test.enrolment,
        split: current.split,
      };
    }
    case 'change': {
      if (!current) throw new Error(`${test.id} isn't running`);
      if (!input.reason.trim()) throw new Error('A change needs a --reason');
      const enrolment = input.enrolment ?? current.enrolment;
      const split = input.split ?? current.split;
      if (!isPercentage(enrolment, 1, 100) || !isPercentage(split, 1, 99)) {
        throw new Error(
          'enrolment must be a whole number, 1 to 100, and split 1 to 99'
        );
      }
      if (enrolment === current.enrolment && split === current.split) {
        return current;
      }
      return { version: current.version + 1, enrolment, split };
    }
    case 'finish':
      return null;
  }
}

const historyChange = {
  start: 'started',
  ramp: 'ramped',
  change: 'changed',
} as const;

/**
 * tests.json after a command on prod. Returns the same file when the change
 * is already recorded.
 */
export function applyCommand(
  file: TestsFile,
  input: CommandInput,
  now: string
): TestsFile {
  const test = file.tests.find(t => t.id === input.id);
  if (!test) {
    throw new Error(
      `${input.id} isn't in tests.json. Define it in tests.ts and run yarn deploy first.`
    );
  }

  if (test.state === 'finished') {
    if (input.command === 'finish' && input.decision === test.decision) {
      return file;
    }
    throw new Error(
      `${test.id} has finished, with a decision to ${test.decision}`
    );
  }

  let updated: PublishedBetaTest;
  if (input.command === 'finish') {
    updated = {
      ...test,
      state: 'finished',
      running: null,
      decision: input.decision,
      history: [
        ...test.history,
        { at: now, change: 'finished', decision: input.decision },
      ],
    };
  } else {
    const next = nextPercentages(test, test.running, input);
    if (!next || next === test.running) return file;
    updated = {
      ...test,
      state: 'running',
      running: next,
      history: [
        ...test.history,
        {
          at: now,
          change: historyChange[input.command],
          ...next,
          ...(input.command === 'change' && { reason: input.reason }),
        },
      ],
    };
  }

  return { tests: file.tests.map(t => (t.id === test.id ? updated : t)) };
}

/**
 * The stage store's entries after a command. Stage keeps no record, so the
 * current percentages come from the store itself.
 */
export function applyStageCommand(
  entries: StoreEntry[],
  test: PublishedBetaTest,
  input: CommandInput
): StoreEntry[] {
  // Finishing on stage still works after prod, to clear the stage store
  if (test.state === 'finished' && input.command !== 'finish') {
    throw new Error(
      `${test.id} has finished, with a decision to ${test.decision}`
    );
  }
  const existing = entries.find(e => e.id === test.id);
  const current = existing
    ? {
        version: existing.version,
        enrolment: existing.enrolment,
        split: existing.split,
      }
    : null;
  const next = nextPercentages(test, current, input);
  // Unchanged, so a repeat run doesn't reorder the store and rewrite it
  if (next === current) return entries;
  const others = entries.filter(e => e.id !== test.id);
  return next ? [...others, storeEntry(test, next)] : others;
}
