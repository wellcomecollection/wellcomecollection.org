import NextLink from 'next/link';
import styled, { css } from 'styled-components';

import { typography } from '@weco/common/utils/classnames';
import Space from '@weco/common/views/components/styled/Space';
import {
  containerEdge,
  containerPadding,
  mediaBackgroundColor,
  pageBackgroundColor,
} from '@weco/common/views/themes/config';

export const TRANSITION_MS = 300;
export const GRID_COLUMNS = 12;
export const SIDEBAR_COLUMNS = { default: 6, min: 3, max: 9 };

// The narrowest the results grid gets, inside its padding, so on narrower
// screens the sidebar can't reach 9 columns
const MIN_GRID_WIDTH = 200;

/**
 * Full screen over everything below the `sm` breakpoint, sliding up from the
 * bottom, and a column beside the results from `sm` up, sliding in from the
 * right over space the results have already given up. From `sm` up it covers
 * `--sidebar-columns` of the grid, plus the space to the right of the grid.
 */
export const SidebarWrapper = styled.section<{
  $isOpen: boolean;
  $isInstant: boolean;
}>`
  position: fixed;
  inset: 0;
  z-index: 1001;
  display: flex;
  flex-direction: column;
  background-color: ${props => props.theme.color(pageBackgroundColor)};
  color: ${props => props.theme.color('neutral.70')};
  transform: ${props => (props.$isOpen ? 'none' : 'translateY(100%)')};
  transition: ${props =>
    props.$isInstant ? 'none' : `transform ${TRANSITION_MS}ms ease-in-out`};

  &:focus-visible {
    outline: none;
    box-shadow: none;
  }

  ${props => {
    const gap = props.theme.spacingUnits['100'];
    const edge = containerEdge(props.theme.sizes.lg);
    const columns = 'var(--sidebar-columns)';

    return props.theme.media('sm')(`
      position: sticky;
      inset: auto;
      top: 0;
      z-index: auto;
      transform: ${props.$isOpen ? 'none' : 'translateX(100%)'};
      flex: 0 0 calc(${edge} + ${columns} * (100% - 2 * ${edge}) / ${GRID_COLUMNS} + ${gap});
      /* Otherwise a long title or wide image could stop it getting narrower */
      min-width: 0;
      max-width: calc(100% - ${edge} - ${containerPadding} - ${MIN_GRID_WIDTH}px);
      height: 100vh;
      border-left: ${gap} solid ${props.theme.color('neutral.10')};
      box-shadow: inset 1px 0 0 ${props.theme.color('neutral.300')};
    `);
  }}

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

// Inside the wrapper, so the resize handle can sit over the wrapper's border
// without scrolling with the content or being clipped by it
export const SidebarScroller = styled(Space).attrs({
  $h: { size: 'md', properties: ['padding-left', 'padding-right'] },
  $v: { size: 'md', properties: ['padding-top', 'padding-bottom'] },
})`
  flex: 1;

  /* Without this it grows to fit the details rather than scrolling them */
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;

  ${props =>
    props.theme.media('sm')(`
      overscroll-behavior: auto;
    `)}
`;

/**
 * Over the gap to the left of the sidebar, and a little either side of it, so
 * it's at least 24px wide to grab, and wider for touch.
 */
export const ResizeHandle = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(-${props => props.theme.spacingUnits['100']} - 8px);
  z-index: 1;
  width: 24px;
  cursor: col-resize;
  touch-action: none;

  @media (pointer: coarse) {
    left: calc(-${props => props.theme.spacingUnits['100']} - 18px);
    width: 44px;
  }
`;

const labelledIconButton = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 44px;
`;

export const CloseButton = styled(Space).attrs<{
  type?: string;
  $hasLabel?: boolean;
}>(props => ({
  as: 'button',
  type: props.type || 'button',
  $v: { size: 'md', properties: ['margin-bottom'] },
  className: props.$hasLabel ? typography('body', 'sm', 'regular') : undefined,
}))<{ $hasLabel?: boolean }>`
  appearance: none;
  display: block;
  margin-left: auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;

  /* Full screen, the label sits to the left of the icon rather than under it */
  ${props =>
    props.$hasLabel &&
    css`
      ${labelledIconButton}
      flex-direction: row-reverse;
      gap: ${props.theme.spacingUnits['100']};

      ${props.theme.media('sm')(`
        flex-direction: column;
        gap: 2px;
      `)}
    `}
`;

export const SidebarHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
`;

export const StepButtons = styled.div`
  display: flex;
  gap: ${props => props.theme.spacingUnits['200']};
`;

export const StepButton = styled.button.attrs({
  type: 'button',
  className: typography('body', 'sm', 'regular'),
})`
  ${labelledIconButton}
  appearance: none;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;

  /* aria-disabled rather than disabled, so it keeps focus at the first or last image */
  &[aria-disabled='true'] {
    color: ${props => props.theme.color('neutral.500')};
    cursor: default;
  }
`;

/**
 * Full screen only, where the header's step buttons are hidden. Sits below the
 * scrolling details rather than over them, so it doesn't cover their scrollbar.
 */
export const StepBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: ${props => props.theme.spacingUnits['100']}
    ${props => props.theme.spacingUnits['200']};
  background-color: ${props => props.theme.color('neutral.70')};
  color: ${props => props.theme.color(pageBackgroundColor)};

  ${StepButton} {
    flex-direction: row;
    gap: ${props => props.theme.spacingUnits['100']};
    padding: ${props => props.theme.spacingUnits['150']} 0;
  }

  ${StepButton}:last-child {
    flex-direction: row-reverse;
  }
`;

export const LoadingWrapper = styled.div`
  height: 350px;
`;

export const THUMBNAIL_MAX_HEIGHT_VH = 70;
export const THUMBNAIL_ASPECT_RATIO_PROPERTY = '--thumbnail-aspect-ratio';

export const ThumbnailPanel = styled(Space).attrs({
  $v: { size: 'md', properties: ['margin-bottom'] },
})`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 350px;
  background-color: ${props => props.theme.color(mediaBackgroundColor)};
`;

export const ThumbnailLink = styled(NextLink)`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 10px;

  img {
    width: auto;
    max-width: calc(100% - 20px);
    max-height: 100%;

    /* Safari doesn't respond to max-height/width like the other browsers, we need this to ensure it's not warped. */
    object-fit: contain;
  }
`;

export const LargeThumbnailPanel = styled(Space).attrs({
  $v: { size: 'md', properties: ['margin-bottom'] },
})`
  display: flex;
  justify-content: center;
  ${props =>
    props.theme.makeSpacePropertyValues('sm', [
      'padding-top',
      'padding-right',
      'padding-bottom',
      'padding-left',
    ])}
  background-color: ${props => props.theme.color(mediaBackgroundColor)};
`;

export const LargeThumbnailLink = styled(NextLink)<{ $background?: string }>`
  display: block;
  width: min(
    100%,
    ${THUMBNAIL_MAX_HEIGHT_VH}vh * var(${THUMBNAIL_ASPECT_RATIO_PROPERTY})
  );
  aspect-ratio: var(${THUMBNAIL_ASPECT_RATIO_PROPERTY});
  background-color: ${props => props.$background || 'transparent'};

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
`;

export const Title = styled.h2.attrs({
  className: typography('body', 'xl', 'strong'),
})`
  margin-bottom: 0;
`;

export const MetadataWrapper = styled(Space).attrs({
  className: typography('body', 'md', 'regular'),
  $v: { size: 'xs', properties: ['margin-top', 'margin-bottom'] },
})`
  color: ${props => props.theme.color('neutral.600')};
`;

export const DetailsSection = styled(Space).attrs({
  $v: { size: 'md', properties: ['row-gap'] },
})`
  display: flex;
  flex-direction: column;
`;

export const DetailsButtons = styled(Space).attrs({
  $v: { size: 'sm', properties: ['row-gap'] },
  $h: { size: 'sm', properties: ['column-gap'] },
})`
  display: flex;
  flex-wrap: wrap;
`;

export const DetailsList = styled(Space).attrs({
  as: 'dl',
  className: typography('body', 'md', 'regular'),
  $v: { size: 'sm', properties: ['row-gap'] },
})`
  display: grid;
  margin: 0;

  ${props =>
    props.theme.media('sm')(`
      grid-template-columns: fit-content(50%) minmax(0, 1fr);
      column-gap: ${props.theme.spacingUnits['200']};
    `)}
`;

export const DetailsGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => props.theme.spacingUnits['050']};

  ${props =>
    props.theme.media('sm')(`
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      align-items: baseline;
    `)}
`;

export const DetailsLabel = styled.dt`
  color: ${props => props.theme.color('neutral.600')};
`;

export const DetailsValue = styled.dd`
  min-width: 0;
  margin: 0;
`;
