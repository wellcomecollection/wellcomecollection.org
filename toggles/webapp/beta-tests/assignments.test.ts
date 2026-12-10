import { assignedBetaPhase, parseBetaAssignments } from './assignments';
import { ready, running } from './fixtures';

describe('parseBetaAssignments', () => {
  it('reads each test and its cohort', () => {
    expect(parseBetaAssignments('testA:1:variant|testB:2:outside')).toEqual({
      testA: { version: 1, cohort: 'variant' },
      testB: { version: 2, cohort: 'outside' },
    });
  });

  it('reads a cookie that is URL-encoded, as the browser holds it', () => {
    expect(
      parseBetaAssignments('testA%3A1%3Acontrol%7CtestB%3A1%3Avariant')
    ).toEqual({
      testA: { version: 1, cohort: 'control' },
      testB: { version: 1, cohort: 'variant' },
    });
  });

  it('ignores the whole list if any entry cannot be read', () => {
    expect(parseBetaAssignments('testA:1:variant|junk')).toEqual({});
    expect(parseBetaAssignments('%E0%A4%A')).toEqual({});
  });

  it('has no assignments without a cookie', () => {
    expect(parseBetaAssignments(undefined)).toEqual({});
  });
});

describe('assignedBetaPhase', () => {
  const flag = {
    phases: [{ id: 'phase1' }, { id: 'phase2' }, { id: 'phase3' }],
    defaultPhase: 'phase1',
  };
  const test = running(100, { flag: 'somePhases', value: 'phase3' });
  const variant = { testOne: { version: 1, cohort: 'variant' as const } };

  it('is the phase being tested for a browser in the variant', () => {
    expect(assignedBetaPhase(flag, test, variant)).toBe('phase3');
  });

  it('is nothing for control, outside, or no assignment', () => {
    for (const cohort of ['control', 'outside'] as const) {
      expect(
        assignedBetaPhase(flag, test, { testOne: { version: 1, cohort } })
      ).toBeUndefined();
    }
    expect(assignedBetaPhase(flag, test, {})).toBeUndefined();
  });

  it('follows a preview cookie over the assignment', () => {
    expect(assignedBetaPhase(flag, test, {}, { testOne: 'true' })).toBe(
      'phase3'
    );
    expect(
      assignedBetaPhase(flag, test, variant, { testOne: 'false' })
    ).toBeUndefined();
  });

  it("puts a preview before the browser's own choice, and that before the assignment", () => {
    expect(assignedBetaPhase(flag, test, {}, { testOne: 'true' }, true)).toBe(
      'phase3'
    );
    expect(assignedBetaPhase(flag, test, variant, {}, true)).toBeUndefined();
  });

  it('is nothing when there is no running test', () => {
    expect(assignedBetaPhase(flag, undefined, variant)).toBeUndefined();
    expect(
      assignedBetaPhase(
        flag,
        ready({ flag: 'somePhases', value: 'phase3' }),
        variant
      )
    ).toBeUndefined();
  });

  it('is nothing when the phase is not ahead of the public one', () => {
    const behind = running(100, { flag: 'somePhases', value: 'phase1' });
    expect(assignedBetaPhase(flag, behind, variant)).toBeUndefined();
    const unknown = running(100, { flag: 'somePhases', value: 'phase9' });
    expect(assignedBetaPhase(flag, unknown, variant)).toBeUndefined();
  });

  it('is any phase of the test when nothing is public yet', () => {
    const noneYet = { ...flag, defaultPhase: null };
    const first = running(100, { flag: 'somePhases', value: 'phase1' });
    expect(assignedBetaPhase(noneYet, first, variant)).toBe('phase1');
  });
});
