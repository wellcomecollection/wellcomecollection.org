import { createGlobalStyle, css } from 'styled-components';

import { fonts } from './base/fonts';
import { layout } from './base/layout';
import { normalize } from './base/normalize';
import { row } from './base/row';
import { wellcomeNormalize } from './base/wellcome-normalize';
import { colorCustomProperties, Size, themeValues } from './config';
import { makeTypographyClasses, typography } from './typography';
import { utilityClasses } from './utility-classes';

type Classes = typeof classes;
const classes = {
  displayNone: 'display-none',
  displayBlock: 'display-block',
};
type SizedClasses = {
  small: Classes;
  medium: Classes;
  large: Classes;
  xlarge: Classes;
};

const sizesClasses = Object.keys(themeValues.sizes).reduce((acc, size) => {
  const o = Object.entries(classes).reduce((acc, [key, val]) => {
    return {
      ...acc,
      [key]: `${size}-${val}`,
    };
  }, {});

  return {
    ...acc,
    [size]: o,
  };
}, {});

// We know these types to be true but typescript and `.keys` and `.reduce` doesn't play all that nice
// TODO: Remove type coercion, by replacing these classes with a styled wrapper
// https://github.com/wellcomecollection/wellcomecollection.org/issues/13999
// see: https://fettblog.eu/typescript-better-object-keys/
const cls = {
  ...classes,
  ...sizesClasses,
} as unknown as Classes & SizedClasses;

const GlobalStyle = createGlobalStyle`
  ${colorCustomProperties}
  ${css`
    .${cls.displayBlock} {
      display: block;
    }
    .${cls.displayNone} {
      display: none;
    }
  `}
  ${css`
    ${Object.keys(themeValues.sizes).map(
      size => css`
        .${cls[size as Size].displayNone} {
          ${props => props.theme.media(size as Size)`
          display: none;
        `}
        }
        .${cls[size as Size].displayBlock} {
          ${props => props.theme.media(size as Size)`
          display: block;
        `}
        }
      `
    )}
  `}
  ${utilityClasses}
  ${normalize}
  ${wellcomeNormalize}
  ${layout}
  ${row}
  ${fonts}
  ${typography}
  ${makeTypographyClasses()}
`;

// Static theme instance for backward compatibility
// Used by: TypeScript type definitions (styled.d.ts), test utilities, and Storybook configuration
export default themeValues;
export { GlobalStyle };

// Export ThemeInterface for styled-components type augmentation
// Used by workspace styled.d.ts files to augment DefaultTheme
export type ThemeInterface = typeof themeValues;
