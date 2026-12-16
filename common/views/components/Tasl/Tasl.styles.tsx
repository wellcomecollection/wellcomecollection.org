import styled, { css } from 'styled-components';

import { typography } from '@weco/common/utils/classnames';
import Space from '@weco/common/views/components/styled/Space';

export const StyledTasl = styled.div.attrs({
  className: `${typography('caption', 'md', 'regular')} plain-text tasl`, // Need the tasl class as it's used with ImageGallery styled components
})<{ $positionAtTop: boolean; $isEnhanced: boolean }>`
  text-align: right;
  ${props =>
    props.$positionAtTop ? 'top: 0; bottom: auto;' : 'top: auto; bottom: 0;'}
  left: 0;
  right: 0;
  z-index: 2;
  position: ${props => (props.$isEnhanced ? 'absolute' : 'static')};
`;

type TaslButtonProps = {
  $positionAtTop: boolean;
  $isActive: boolean;
};

// When the credit is open, line the button up with the first (or last) line
// of text: InfoContainer's padding, plus half the difference between the
// line height and the icon. The button inherits the caption's line-height so
// 1lh matches the text, rather than the 1.15 normalize gives buttons
export const TaslButton = styled.button<TaslButtonProps>`
  position: absolute;
  right: 0;
  ${props =>
    props.$positionAtTop
      ? 'top: 2px; bottom: auto;'
      : 'top: auto; bottom: 2px;'}

  ${props =>
    props.$isActive &&
    css`
      font: inherit;
      ${props.theme.makeSpacePropertyValues('xs', [
        props.$positionAtTop ? 'top' : 'bottom',
      ])}
      ${props.$positionAtTop ? 'margin-top' : 'margin-bottom'}: calc(
        (1lh - ${props.theme.iconDimension}px) / 2
      );
    `}
`;

type TaslIconProps = {
  $isEnhanced: boolean;
};
export const TaslIcon = styled.span<TaslIconProps>`
  align-items: center;
  justify-content: center;
  background: rgb(29, 29, 29, 0.61);
  color: ${props => props.theme.color('white')};
  width: ${props => `${props.theme.iconDimension}px`};
  height: ${props => `${props.theme.iconDimension}px`};
  border-radius: 50%;
  display: ${props => (props.$isEnhanced ? 'flex' : 'inline')};
`;

export const InfoContainer = styled(Space).attrs({
  $v: { size: 'xs', properties: ['padding-top', 'padding-bottom'] },
  $h: { size: 'xs', properties: ['padding-left'] },
})`
  color: ${props => props.theme.color('white')};
  background-color: ${props => props.theme.color('black')};
  padding-right: 36px;
`;
