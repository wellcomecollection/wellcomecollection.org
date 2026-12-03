import type { PublishedBetaTest } from './beta-test-definitions';
import type { StoreEntry } from './beta-test-store';
import type { BetaTestDefinition } from './tests';

// Fixtures use made-up flags, which the real flag types would reject
export type FixtureOverrides = Record<string, unknown>;

export const ADDED = '2026-01-01T00:00:00.000Z';
export const NOW = '2026-01-02T00:00:00.000Z';

export const definition = (
  overrides: FixtureOverrides = {}
): BetaTestDefinition =>
  ({
    id: 'testOne',
    title: 'Test one',
    description: 'A test',
    enrolment: 100,
    split: 50,
    paths: ['/works'],
    ...overrides,
  }) as BetaTestDefinition;

export const ready = (overrides: FixtureOverrides = {}): PublishedBetaTest => ({
  ...definition(overrides),
  state: 'ready',
  running: null,
  decision: null,
  history: [{ at: ADDED, change: 'added' }],
});

export const running = (
  enrolment: number,
  overrides: FixtureOverrides = {}
): PublishedBetaTest => ({
  ...ready(overrides),
  state: 'running',
  running: { version: 1, enrolment, split: 50 },
  history: [
    { at: ADDED, change: 'added' },
    { at: ADDED, change: 'started', version: 1, enrolment, split: 50 },
  ],
});

export const entry = (
  id: string,
  paths: string[] = ['/works']
): StoreEntry => ({
  id,
  version: 1,
  enrolment: 100,
  split: 50,
  paths,
});
