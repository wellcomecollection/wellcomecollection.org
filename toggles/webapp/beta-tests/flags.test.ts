import { NOW, running } from './fixtures';
import { checkFlagFree, checkPublicValue, checkVariantAhead } from './flags';
import { applyCommand } from './state';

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

describe('checkFlagFree', () => {
  const test = { id: 'testOne', flag: 'somePhases' };

  it('refuses when another running test has the same flag', () => {
    expect(() =>
      checkFlagFree(test, [{ id: 'testTwo', flag: 'somePhases' }], 'prod')
    ).toThrow(/somePhases already has a running beta test on prod, testTwo/);
  });

  it('allows running tests on other flags, or with no flag', () => {
    expect(() =>
      checkFlagFree(
        test,
        [{ id: 'testTwo', flag: 'otherFlag' }, { id: 'testThree' }],
        'prod'
      )
    ).not.toThrow();
  });

  it('allows a test with no flag', () => {
    expect(() =>
      checkFlagFree({ id: 'testOne' }, [{ id: 'testTwo' }], 'prod')
    ).not.toThrow();
  });

  it("ignores the test's own entry, so a repeat start still runs", () => {
    expect(() => checkFlagFree(test, [test], 'prod')).not.toThrow();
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
