import { ready, running } from './fixtures';
import { betaShare, runningTestFor } from './share';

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
