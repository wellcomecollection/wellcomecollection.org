import { parseStarredToggles } from './toggles.helpers';

describe('parseStarredToggles', () => {
  it('reads a comma-separated list of ids', () => {
    expect(parseStarredToggles('apiToolbar,brandIcons')).toEqual([
      'apiToolbar',
      'brandIcons',
    ]);
  });

  it('is empty without a cookie', () => {
    expect(parseStarredToggles(undefined)).toEqual([]);
    expect(parseStarredToggles('')).toEqual([]);
  });

  it('skips empty entries', () => {
    expect(parseStarredToggles(',apiToolbar,,')).toEqual(['apiToolbar']);
  });
});
