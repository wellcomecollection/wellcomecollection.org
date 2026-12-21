import { getHumanFriendlyDateString, pluralise } from './formatting';

describe('pluralise', () => {
  it('adds the suffix to any count but one', () => {
    expect(pluralise(0, 'toggle')).toBe('0 toggles');
    expect(pluralise(1, 'toggle')).toBe('1 toggle');
    expect(pluralise(2, 'match', 'es')).toBe('2 matches');
  });
});

describe('getHumanFriendlyDateString', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 21, 15, 0) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('says today for a time earlier today', () => {
    expect(
      getHumanFriendlyDateString(new Date(2026, 11, 21, 9, 30).toISOString())
    ).toMatch(/^today @ /);
  });

  it('says yesterday for a time yesterday', () => {
    expect(
      getHumanFriendlyDateString(new Date(2026, 11, 20, 23, 59).toISOString())
    ).toMatch(/^yesterday @ /);
  });

  // The date's format follows the browser's locale, so this only checks it's
  // not a relative one
  it('gives the date for anything older', () => {
    const result = getHumanFriendlyDateString(
      new Date(2026, 11, 19, 12, 0).toISOString()
    );

    expect(result).not.toMatch(/^(today|yesterday)/);
    expect(result).toContain('2026 @ ');
  });
});
