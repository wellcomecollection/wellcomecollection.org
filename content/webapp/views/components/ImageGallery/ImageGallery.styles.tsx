import styled, { css } from 'styled-components';

import Space from '@weco/common/views/components/styled/Space';
import { pageBackgroundColor } from '@weco/common/views/themes/config';

export const FrameGridWrap = styled(Space).attrs({
  $h: { size: 'md', properties: ['padding-left', 'padding-right'] },
  $v: { size: 'xl', properties: ['margin-bottom'] },
})`
  position: relative;

  ${props =>
    props.theme.media('sm')(`
    padding: 0;
  `)}
`;

type FrameGridProps = { $isThreeUp: boolean };
export const FrameGrid = styled.div<FrameGridProps>`
  display: grid;
  width: 100%;
  grid-template-columns: 1fr;

  ${props =>
    props.theme.media('sm')(`
    grid-template-columns: 1fr 1fr;
  `)}

  ${props =>
    props.theme.media('md')(`
    ${props.$isThreeUp ? 'grid-template-columns: 1fr 1fr 1fr;' : ''}
  `)}
`;

export const FrameItem = styled.div`
  width: 100%;
  background: ${props => props.theme.color('white')};
`;

export const GalleryTitle = styled(Space).attrs({
  as: 'span',
  $v: { size: 'sm', properties: ['margin-bottom'] },
})`
  display: flex;
  align-items: center;

  h2 {
    margin-bottom: 0;
  }
`;

// Flex rather than inline so the wrapper hugs the icon, with no line-box
// height of its own pushing the icon off centre
export const GalleryTitleIcon = styled(Space).attrs({
  as: 'span',
  $h: { size: 'xs', properties: ['margin-right'] },
})`
  display: flex;
`;

type GalleryProps = {
  $isActive: boolean;
  $isStandalone: boolean;
  $pageBackground: 'warmNeutral.300' | typeof pageBackgroundColor;
};
export const Gallery = styled.div<GalleryProps>`
  position: relative;

  .caption {
    display: none;
  }

  .tasl {
    display: none;
  }

  img {
    transition: filter 400ms ease;
  }

  ${props =>
    !props.$isActive &&
    css`
      img:hover {
        filter: brightness(80%);
      }
    `}

  ${props =>
    props.$isActive &&
    css`
      .caption {
        display: block;
      }

      .tasl {
        display: inherit;
      }

      color: ${props.theme.color('neutral.10')};
      background: linear-gradient(
        ${props.theme.color(props.$pageBackground)} 100px,
        ${props.theme.color('neutral.700')} 100px
      );

      ${props.theme.media('sm')(`
      background: linear-gradient(
        ${props.theme.color(props.$pageBackground)} 200px,
        ${props.theme.color('neutral.700')} 200px
      );

      ${
        props.$isStandalone
          ? `background: ${props.theme.color('neutral.700')};`
          : ''
      }
    `)}
    `}

  transition: all 400ms ease;

  ${props =>
    props.$isStandalone &&
    css`
      background: ${props.theme.color('neutral.700')};

      &::before {
        top: 0;

        ${props.theme.media('sm')`
        top: 0;
      `}
      }
    `}

  .close {
    transform: translateX(calc((100vw - 100%) / 2));
    position: sticky;
    top: 18px;
    z-index: 3;
    pointer-events: ${props => (props.$isActive ? 'all' : 'none')};
  }
`;

export const CloseWrapper = styled(Space).attrs({
  $v: { size: 'sm', properties: ['padding-top'] },
})`
  position: absolute;
  display: none;

  .enhanced & {
    display: inherit;
    top: 100px;
    bottom: 0;
    width: 100%;
    pointer-events: none;

    ${props => props.theme.media('sm')`
        top: 200px;
      `}
  }
`;

export const StandaloneWobblyEdge = styled.div`
  position: absolute;
  top: 0;
  width: 100%;
  z-index: 2;
`;

export const DecorativeEdgeWrapper = styled.div`
  position: absolute;
  bottom: -2px;
  width: 100%;
`;

type ButtonContainerProps = { $isHidden: boolean };
export const ButtonContainer = styled.div.attrs<ButtonContainerProps>(
  props => ({
    'aria-hidden': props.$isHidden,
  })
)<ButtonContainerProps>`
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%) translateY(50%);
  z-index: 2;
  opacity: ${props => (props.$isHidden ? 0 : 1)};
  pointer-events: ${props => (props.$isHidden ? 'none' : 'auto')};
`;

type ControlContainerProps = { $isActive: boolean };
export const ControlContainer = styled(Space).attrs<ControlContainerProps>(
  props => ({
    'aria-hidden': !props.$isActive,
    className: 'close',
    $v: { size: 'sm', properties: ['padding-bottom'] },
    $h: { size: 'md', properties: ['margin-right'] },
  })
)<ControlContainerProps>`
  opacity: ${props => (props.$isActive ? 1 : 0)};
  display: flex;
  justify-content: flex-end;
`;
