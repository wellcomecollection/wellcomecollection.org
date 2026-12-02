import { NOW, running } from './beta-test-fixtures';
import { checkPublicValue, checkVariantAhead } from './beta-test-flags';
import { applyCommand } from './beta-test-state';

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
