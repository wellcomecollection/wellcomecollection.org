import {
  BetaTestDecision,
  isPercentage,
  Percentages,
  PublishedBetaTest,
  TestsFile,
} from './beta-test-definitions';
import { StoreEntry, storeEntry } from './beta-test-store';
import type { BetaTestDefinition } from './tests';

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
