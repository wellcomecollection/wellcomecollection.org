import { TestsFile } from './beta-test-definitions';
import { entry, NOW, ready, running } from './beta-test-fixtures';
import { applyCommand, applyStageCommand } from './beta-test-state';
import { STAGE_CANARY } from './beta-test-store';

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
