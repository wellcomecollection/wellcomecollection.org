import { css } from 'styled-components';

export const visuallyHiddenStyles = css`
  border: 0;
  clip-path: inset(50%);
  height: 1px;
  margin: -1px;
  overflow: hidden;
  padding: 0;
  position: absolute;
  width: 1px;
  white-space: nowrap;
`;

// Spring 2023: we went through utility classes and decided to only
// keep the ones that had to do with display status/visibility.
export const utilityClasses = css`
  .is-hidden {
    display: none !important;
  }

  /* Based on screen size */
  .is-hidden-s {
    ${props =>
      props.theme.mediaBetween(
        'zero',
        'sm'
      )(`
        display: none !important;
    `)}
  }

  .is-hidden-m {
    ${props =>
      props.theme.mediaBetween(
        'sm',
        'md'
      )(`
        display: none !important;
    `)}
  }

  .is-hidden-l {
    ${props =>
      props.theme.mediaBetween(
        'md',
        'lg'
      )(`
        display: none !important;
    `)}
  }

  .is-hidden-xl {
    ${props => props.theme.media('lg')`
      display: none !important;
    `}
  }

  /* Based on media type */
  .is-hidden-print {
    @media print {
      display: none;
    }
  }

  /* Removes the element from the flow,
  as well as its visibility */
  .visually-hidden {
    ${visuallyHiddenStyles};
  }

  .visually-hidden-focusable {
    &:active,
    &:focus {
      clip-path: none;
      height: auto;
      margin: 0;
      overflow: visible;
      position: relative;
      z-index: ${props => props.theme.zIndex.skipLink};
      width: auto;
      white-space: inherit;
    }
  }
`;
