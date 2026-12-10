import { ready, running } from './fixtures';
import { betaHistory, betaShare, runningTestFor } from './share';

describe('runningTestFor', () => {
  it('finds the running test that varies a flag', () => {
    const test = running(50, { flag: 'someFlag', value: 'true' });
    expect(runningTestFor('someFlag', [ready(), test])).toBe(test);
  });

  it('ignores a test that is ready, or varies another flag', () => {
    const tests = [
      ready({ flag: 'someFlag', value: 'true' }),
      running(50, { flag: 'otherFlag', value: 'true' }),
    ];
    expect(runningTestFor('someFlag', tests)).toBeUndefined();
  });
});

describe('betaShare', () => {
  it('is the enrolment times the split, as a percentage', () => {
    expect(betaShare({ version: 1, enrolment: 40, split: 50 })).toBe(20);
    expect(betaShare({ version: 1, enrolment: 33, split: 50 })).toBe(16.5);
  });
});

describe('betaHistory', () => {
  it('lists the start, each ramp and each new version, oldest first', () => {
    const test = running(10, { flag: 'someFlag', value: 'true' });
    test.history.push(
      {
        at: '2026-01-05T00:00:00.000Z',
        change: 'ramped',
        version: 1,
        enrolment: 50,
        split: 50,
      },
      {
        at: '2026-01-09T00:00:00.000Z',
        change: 'changed',
        version: 2,
        enrolment: 50,
        split: 20,
      }
    );
    expect(betaHistory(test)).toEqual([
      { label: 'Beta started at 5%', at: test.history[1].at },
      { label: 'Updated to 25%', at: '2026-01-05T00:00:00.000Z' },
      { label: 'Version 2 started at 10%', at: '2026-01-09T00:00:00.000Z' },
    ]);
  });

  it('is empty without a running test', () => {
    expect(betaHistory(undefined)).toEqual([]);
    expect(betaHistory(ready({ flag: 'someFlag', value: 'true' }))).toEqual([]);
  });
});
