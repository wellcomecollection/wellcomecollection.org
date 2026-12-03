import {
  checkFinishedIdsFree,
  TestsFile,
  validateDefinitions,
  withDefinitions,
} from './beta-test-definitions';
import { definition, NOW, ready, running } from './beta-test-fixtures';

// tests.json once testOne has finished, as finishTest would leave it
const finished = (): TestsFile => {
  const test = ready();
  return {
    tests: [
      {
        ...test,
        state: 'finished',
        decision: 'drop',
        history: [
          ...test.history,
          { at: NOW, change: 'finished', decision: 'drop' },
        ],
      },
    ],
  };
};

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
    expect(withDefinitions(finished(), [], NOW)).toEqual(finished());
  });

  it('lets a finished test’s unchanged definition stay', () => {
    expect(withDefinitions(finished(), [definition()], NOW)).toEqual(
      finished()
    );
  });

  it('lets a finished test’s title, description and links be corrected', () => {
    const corrected = definition({
      title: 'Revised',
      documentationLink: 'https://example.com/results',
    });
    const [test] = withDefinitions(finished(), [corrected], NOW).tests;
    expect(test).toEqual({ ...finished().tests[0], ...corrected });
  });

  it.each([
    { split: 20 },
    { hypothesis: 'h', primaryMetric: 'm', successCriteria: 'c' },
  ])('refuses to change a finished test’s %o', overrides => {
    expect(() =>
      withDefinitions(finished(), [definition(overrides)], NOW)
    ).toThrow(/new id/);
  });
});

describe('checkFinishedIdsFree', () => {
  it('refuses a flag or mode that takes a finished test’s id', () => {
    expect(() => checkFinishedIdsFree(finished(), ['testOne'])).toThrow(
      /finished beta test/
    );
    expect(() =>
      checkFinishedIdsFree({ tests: [ready()] }, ['testOne'])
    ).not.toThrow();
  });
});
