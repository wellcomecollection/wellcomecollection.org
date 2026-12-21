import {
  designSystemColors,
  mediaBackgroundColor,
  pageBackgroundColor,
  themeValues as theme,
} from './config';

describe('color', () => {
  it('resolves a design system colour', () => {
    expect(theme.color('orange.30')).toBe('#FFB691');
  });

  it('passes through values CSS resolves itself', () => {
    expect(theme.color('transparent')).toBe('transparent');
    expect(theme.color('currentColor')).toBe('currentColor');
  });

  it('keeps the raw colours map in step with color()', () => {
    expect(designSystemColors['neutral.70']).toBe(theme.color('neutral.70'));
  });

  it("rejects a name the design system doesn't have", () => {
    // @ts-expect-error not a colour the theme knows
    theme.color('indigo.99');
    // @ts-expect-error old palette names are gone
    theme.color('neutral.700');
  });
});

describe('shared colours', () => {
  it('gives the page its off-white background', () => {
    expect(theme.color(pageBackgroundColor)).toBe('#FAFBF7');
  });

  it('keeps media backdrops darker than the text colour', () => {
    expect(theme.color(mediaBackgroundColor)).toBe('#111A1C');
    expect(theme.color('neutral.70')).toBe('#223438');
  });
});
