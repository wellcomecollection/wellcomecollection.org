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

  it('gives the date for anything older', () => {
    const date = new Date(2026, 11, 19, 12, 0);

    // In whatever locale the tests run in, as the function uses that
    const expectedDate = new Intl.DateTimeFormat([], {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    }).format(date);

    const result = getHumanFriendlyDateString(date.toISOString());

    expect(result.slice(0, expectedDate.length + 3)).toBe(`${expectedDate} @ `);
  });
});
