import {
  applyCommand,
  applyStageCommand,
  checkFinishedIdsFree,
  checkGaLength,
  checkPublicValue,
  checkStoreValue,
  checkVariantAhead,
  listedTests,
  prodStoreValue,
  PublishedBetaTest,
  STAGE_CANARY,
  StoreEntry,
  TestsFile,
  validateDefinitions,
  withDefinitions,
  withStageCanary,
} from './beta-tests';
import { BetaTestDefinition } from './tests';

// Fixtures use made-up flags, which the real flag types would reject
type FixtureOverrides = Record<string, unknown>;

const ADDED = '2026-01-01T00:00:00.000Z';
const NOW = '2026-01-02T00:00:00.000Z';

const definition = (overrides: FixtureOverrides = {}): BetaTestDefinition =>
  ({
    id: 'testOne',
    title: 'Test one',
    description: 'A test',
    enrolment: 100,
    split: 50,
    paths: ['/works'],
    ...overrides,
  }) as BetaTestDefinition;

const ready = (overrides: FixtureOverrides = {}): PublishedBetaTest => ({
  ...definition(overrides),
  state: 'ready',
  running: null,
  decision: null,
  history: [{ at: ADDED, change: 'added' }],
});

const running = (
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

const entry = (id: string, paths: string[] = ['/works']): StoreEntry => ({
  id,
  version: 1,
  enrolment: 100,
  split: 50,
  paths,
});

const flags = {
  featureFlags: [{ id: 'someFlag' }],
  phasedFlags: [{ id: 'somePhases', phases: [{ id: 'phase1' }] }],
};

describe('validateDefinitions', () => {
  it('accepts a flag value or a phase', () => {
    expect(() =>
      validateDefinitions(
        [
          definition({ id: 'a', flag: 'someFlag', value: 'true' }),
          definition({ id: 'b', flag: 'somePhases', value: 'phase1' }),
        ],
        flags
      )
    ).not.toThrow();
  });

  it.each([
    ['an id the cookie can’t hold', { id: 'test:one' }],
    ['no paths', { paths: [] }],
    ['a path ending in /', { paths: ['/works/'] }],
    ['an enrolment of 0', { enrolment: 0 }],
    ['a split of 100', { split: 100 }],
    ['an unknown flag', { flag: 'noFlag', value: 'true' }],
    ['a phase the flag lacks', { flag: 'somePhases', value: 'phase9' }],
    ['a flag without a value', { flag: 'someFlag' }],
    [
      'a duration that isn’t a whole number of days',
      { plannedDurationDays: 1.5 },
    ],
    ['a sample of 0', { plannedSamplePerVersion: 0 }],
    ['the canary’s id', { id: 'betaTestsCanary' }],
  ])('refuses %s', (_, overrides) => {
    expect(() => validateDefinitions([definition(overrides)], flags)).toThrow();
  });
});

describe('withDefinitions', () => {
  it('adds a new definition as ready', () => {
    expect(withDefinitions({ tests: [] }, [definition()], NOW)).toEqual({
      tests: [
        {
          ...definition(),
          state: 'ready',
          running: null,
          decision: null,
          history: [{ at: NOW, change: 'added' }],
        },
      ],
    });
  });

  it('updates a running test’s text but keeps its state', () => {
    const file = { tests: [running(5)] };
    const result = withDefinitions(
      file,
      [definition({ title: 'New title' })],
      NOW
    );
    expect(result.tests[0]).toEqual({ ...running(5), title: 'New title' });
  });

  it('updates a ready test’s percentages', () => {
    const result = withDefinitions(
      { tests: [ready()] },
      [definition({ enrolment: 20 })],
      NOW
    );
    expect(result.tests[0].enrolment).toBe(20);
  });

  it.each([
    ['enrolment', { enrolment: 20 }],
    ['split', { split: 20 }],
    ['paths', { paths: ['/search'] }],
    ['flag', { flag: 'someFlag', value: 'true' }],
  ])('refuses to change a running test’s %s', (_, overrides) => {
    expect(() =>
      withDefinitions({ tests: [running(5)] }, [definition(overrides)], NOW)
    ).toThrow(/is running/);
  });

  it.each([ready(), running(5)])('refuses to drop a $state test', test => {
    expect(() => withDefinitions({ tests: [test] }, [], NOW)).toThrow(
      /Finish it/
    );
  });

  it('keeps a finished test after its definition is deleted', () => {
    const finished = applyCommand(
      { tests: [ready()] },
      { command: 'finish', id: 'testOne', decision: 'drop' },
      NOW
    );
    expect(withDefinitions(finished, [], NOW)).toEqual(finished);
  });

  it('lets a finished test’s unchanged definition stay', () => {
    const finished = applyCommand(
      { tests: [ready()] },
      { command: 'finish', id: 'testOne', decision: 'drop' },
      NOW
    );
    expect(withDefinitions(finished, [definition()], NOW)).toEqual(finished);
  });

  it('refuses to edit a finished test’s definition', () => {
    const finished = applyCommand(
      { tests: [ready()] },
      { command: 'finish', id: 'testOne', decision: 'drop' },
      NOW
    );
    expect(() =>
      withDefinitions(finished, [definition({ title: 'Revised' })], NOW)
    ).toThrow(/new id/);
  });
});

describe('applyCommand', () => {
  const start = (file: TestsFile, ramp?: number) =>
    applyCommand(file, { command: 'start', id: 'testOne', ramp }, NOW);

  it('starts a test at its planned percentages', () => {
    const [test] = start({ tests: [ready()] }).tests;
    expect(test.state).toBe('running');
    expect(test.running).toEqual({ version: 1, enrolment: 100, split: 50 });
    expect(test.history.at(-1)).toEqual({
      at: NOW,
      change: 'started',
      version: 1,
      enrolment: 100,
      split: 50,
    });
  });

  it('starts a test at a safety ramp, then ramps it to the plan', () => {
    const started = start({ tests: [ready()] }, 5);
    expect(started.tests[0].running).toEqual({
      version: 1,
      enrolment: 5,
      split: 50,
    });
    const ramped = applyCommand(
      started,
      { command: 'ramp', id: 'testOne' },
      NOW
    );
    expect(ramped.tests[0].running).toEqual({
      version: 2,
      enrolment: 100,
      split: 50,
    });
  });

  it('refuses to restart a running test at a different ramp', () => {
    const started = start({ tests: [ready()] }, 5);
    expect(start(started, 5)).toBe(started);
    expect(() => start(started, 20)).toThrow(/rampTest or changeTest/);
  });

  it('refuses a ramp that isn’t below the plan', () => {
    expect(() => start({ tests: [ready({ enrolment: 10 })] }, 10)).toThrow(
      /--ramp/
    );
  });

  it('returns the same file when the change is already recorded', () => {
    const started = start({ tests: [ready()] });
    expect(start(started)).toBe(started);
    expect(applyCommand(started, { command: 'ramp', id: 'testOne' }, NOW)).toBe(
      started
    );
  });

  it('records a change with its reason and a new version', () => {
    const changed = applyCommand(
      { tests: [running(100)] },
      { command: 'change', id: 'testOne', enrolment: 50, reason: 'Too slow' },
      NOW
    );
    expect(changed.tests[0].running).toEqual({
      version: 2,
      enrolment: 50,
      split: 50,
    });
    expect(changed.tests[0].history.at(-1)).toMatchObject({
      change: 'changed',
      reason: 'Too slow',
    });
  });

  it('refuses a change with no reason', () => {
    expect(() =>
      applyCommand(
        { tests: [running(100)] },
        { command: 'change', id: 'testOne', enrolment: 50, reason: ' ' },
        NOW
      )
    ).toThrow(/reason/);
  });

  it('refuses to ramp or change a test that isn’t running', () => {
    expect(() =>
      applyCommand(
        { tests: [ready()] },
        { command: 'ramp', id: 'testOne' },
        NOW
      )
    ).toThrow(/isn't running/);
  });

  it('finishes a test with its decision', () => {
    const [test] = applyCommand(
      { tests: [running(100)] },
      { command: 'finish', id: 'testOne', decision: 'ship' },
      NOW
    ).tests;
    expect(test).toMatchObject({
      state: 'finished',
      running: null,
      decision: 'ship',
    });
    expect(test.history.at(-1)).toEqual({
      at: NOW,
      change: 'finished',
      decision: 'ship',
    });
  });

  it('refuses to restart a finished test', () => {
    const finished = applyCommand(
      { tests: [running(100)] },
      { command: 'finish', id: 'testOne', decision: 'drop' },
      NOW
    );
    expect(() => start(finished)).toThrow(/has finished/);
  });

  it('refuses a test that isn’t in tests.json', () => {
    expect(() => start({ tests: [] })).toThrow(/yarn deploy/);
  });
});

describe('what the stores and toggles.json hold', () => {
  const file: TestsFile = {
    tests: [
      running(5, { flag: 'someFlag', value: 'true' }),
      ready({ id: 'testTwo' }),
      applyCommand(
        { tests: [ready({ id: 'testThree' })] },
        { command: 'finish', id: 'testThree', decision: 'drop' },
        NOW
      ).tests[0],
    ],
  };

  it('puts only running tests in the prod store, with their flag', () => {
    expect(prodStoreValue(file)).toEqual([
      {
        id: 'testOne',
        version: 1,
        enrolment: 5,
        split: 50,
        paths: ['/works'],
        flag: 'someFlag',
        value: 'true',
      },
    ]);
  });

  it('lists tests that haven’t finished in toggles.json', () => {
    expect(listedTests(file)).toEqual([
      { id: 'testOne', title: 'Test one', paths: ['/works'], state: 'running' },
      { id: 'testTwo', title: 'Test one', paths: ['/works'], state: 'ready' },
    ]);
  });
});

describe('applyStageCommand', () => {
  it('starts, ramps and finishes from the stage store alone', () => {
    const test = ready({ enrolment: 50 });
    const started = applyStageCommand([STAGE_CANARY], test, {
      command: 'start',
      id: 'testOne',
      ramp: 5,
    });
    expect(started).toEqual([
      STAGE_CANARY,
      { ...entry('testOne'), enrolment: 5 },
    ]);
    const ramped = applyStageCommand(started, test, {
      command: 'ramp',
      id: 'testOne',
    });
    expect(ramped[1]).toEqual({
      ...entry('testOne'),
      version: 2,
      enrolment: 50,
    });
    expect(
      applyStageCommand(ramped, test, {
        command: 'finish',
        id: 'testOne',
        decision: 'drop',
      })
    ).toEqual([STAGE_CANARY]);
  });

  it('leaves the store as it is when a command repeats', () => {
    const entries = [STAGE_CANARY, entry('testOne'), entry('testTwo')];
    expect(
      applyStageCommand(entries, ready(), { command: 'start', id: 'testOne' })
    ).toBe(entries);
  });

  it('can still clear a test from stage after it finishes on prod', () => {
    const finished = applyCommand(
      { tests: [running(100)] },
      { command: 'finish', id: 'testOne', decision: 'ship' },
      NOW
    ).tests[0];
    expect(
      applyStageCommand([STAGE_CANARY, entry('testOne')], finished, {
        command: 'finish',
        id: 'testOne',
        decision: 'drop',
      })
    ).toEqual([STAGE_CANARY]);
  });
});

describe('withStageCanary', () => {
  it('keeps the canary first, once, whatever the store held', () => {
    expect(withStageCanary([])).toEqual([STAGE_CANARY]);
    expect(withStageCanary([entry('testOne'), STAGE_CANARY])).toEqual([
      STAGE_CANARY,
      entry('testOne'),
    ]);
  });
});

describe('checkStoreValue', () => {
  it('refuses a value over 1 KB', () => {
    const entries = Array.from({ length: 16 }, (_, i) => entry(`test${i}`));
    expect(() => checkStoreValue(entries.slice(0, 2))).not.toThrow();
    expect(() => checkStoreValue(entries)).toThrow(/1024/);
  });
});

describe('checkGaLength', () => {
  const longId = (n: number) => `${'a'.repeat(30)}${n}`;

  it('refuses tests on the same pages that would go over 100 characters', () => {
    const others = [entry(longId(1)), entry(longId(2), ['/works/abc'])];
    expect(() => checkGaLength(entry(longId(3)), others)).toThrow(/100/);
  });

  it('counts only the tests that share a page', () => {
    // No page has both /works/a and /works/b, so a page has at most two tests
    const others = [
      entry(longId(1), ['/works/a']),
      entry(longId(2), ['/works/b']),
    ];
    expect(() => checkGaLength(entry(longId(3)), others)).not.toThrow();
  });

  it('ignores tests on other pages', () => {
    const others = [
      entry(longId(1), ['/search']),
      entry(longId(2), ['/events']),
    ];
    expect(() => checkGaLength(entry(longId(3)), others)).not.toThrow();
  });
});

describe('checkFinishedIdsFree', () => {
  it('refuses a flag or mode that takes a finished test’s id', () => {
    const finished = applyCommand(
      { tests: [ready()] },
      { command: 'finish', id: 'testOne', decision: 'drop' },
      NOW
    );
    expect(() => checkFinishedIdsFree(finished, ['testOne'])).toThrow(
      /finished beta test/
    );
    expect(() =>
      checkFinishedIdsFree({ tests: [ready()] }, ['testOne'])
    ).not.toThrow();
  });
});

describe('checkVariantAhead', () => {
  const phases = [{ id: 'phase1' }, { id: 'phase2' }, { id: 'phase3' }];
  const publicFlags = (defaultPhase: string | null) => ({
    featureFlags: [{ id: 'someFlag', defaultValue: true }],
    phasedFlags: [{ id: 'somePhases', phases, defaultPhase }],
  });
  const test = (value: string) => ({
    id: 'testOne',
    flag: 'somePhases',
    value,
  });

  it('accepts a phase after the public one', () => {
    expect(() =>
      checkVariantAhead(test('phase2'), publicFlags('phase1'))
    ).not.toThrow();
    expect(() =>
      checkVariantAhead(test('phase1'), publicFlags(null))
    ).not.toThrow();
  });

  it.each(['phase1', 'phase2'])('refuses %s when phase2 is public', value => {
    expect(() => checkVariantAhead(test(value), publicFlags('phase2'))).toThrow(
      /no newer/
    );
  });

  it('refuses a feature flag that is already public', () => {
    expect(() =>
      checkVariantAhead(
        { id: 'testOne', flag: 'someFlag', value: 'true' },
        publicFlags(null)
      )
    ).toThrow(/same as its control/);
  });
});

describe('checkPublicValue', () => {
  const phases = [{ id: 'phase1' }, { id: 'phase2' }, { id: 'phase3' }];
  const file = {
    tests: [running(100, { flag: 'somePhases', value: 'phase2' })],
  };

  it('refuses to make a phase past a running variant public', () => {
    expect(() =>
      checkPublicValue(file, 'somePhases', 'phase3', phases)
    ).toThrow(/Finish it with yarn finishTest before/);
  });

  it('says to finish the test when the public phase reaches the variant', () => {
    expect(checkPublicValue(file, 'somePhases', 'phase2', phases)).toEqual([
      expect.stringMatching(/Finish it/),
    ]);
  });

  it('says nothing for an earlier phase or another flag', () => {
    expect(checkPublicValue(file, 'somePhases', 'phase1', phases)).toEqual([]);
    expect(checkPublicValue(file, 'otherFlag', 'phase3', phases)).toEqual([]);
  });

  it('allows any phase once the test has finished', () => {
    const finished = applyCommand(
      file,
      { command: 'finish', id: 'testOne', decision: 'ship' },
      NOW
    );
    expect(checkPublicValue(finished, 'somePhases', 'phase3', phases)).toEqual(
      []
    );
  });

  it('says to finish a feature flag test when the flag goes public', () => {
    const flagFile = {
      tests: [running(100, { flag: 'someFlag', value: 'true' })],
    };
    expect(checkPublicValue(flagFile, 'someFlag', 'true')).toEqual([
      expect.stringMatching(/Finish it/),
    ]);
    expect(checkPublicValue(flagFile, 'someFlag', 'false')).toEqual([]);
  });
});
