import {
  colorCustomProperties,
  designSystemColors,
  mediaBackgroundColor,
  pageBackgroundColor,
  themeValues as theme,
} from './config';

describe('color', () => {
  it('resolves a design system colour to its custom property', () => {
    expect(theme.color('orange.30')).toBe('var(--wds-color-orange-30)');
    expect(theme.color('ui.blue.40')).toBe('var(--wds-color-ui-blue-40)');
  });

  it('defines every custom property color() can return', () => {
    const css = colorCustomProperties.join('');

    expect(css).toContain('--wds-color-orange-30: #FFB691;');
    expect(css).toContain('--wds-color-ui-blue-40: #549FE9;');
  });

  it('passes through values CSS resolves itself', () => {
    expect(theme.color('transparent')).toBe('transparent');
    expect(theme.color('currentColor')).toBe('currentColor');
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
    expect(designSystemColors[pageBackgroundColor]).toBe('#FAFBF7');
  });

  it('keeps media backdrops darker than the text colour', () => {
    expect(designSystemColors[mediaBackgroundColor]).toBe('#111A1C');
    expect(designSystemColors['neutral.70']).toBe('#223438');
  });
});
