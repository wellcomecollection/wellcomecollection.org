import styled from 'styled-components';

import { typography } from '@weco/common/utils/classnames';
import { Container } from '@weco/common/views/components/styled/Container';
import Space from '@weco/common/views/components/styled/Space';
import { ThemeColor } from '@weco/common/views/themes/config';

export const BannerContainer = styled(Space).attrs({
  $v: { size: 'sm', properties: ['padding-top', 'padding-bottom'] },
  className: typography('body', 'md', 'regular'),
})<{ $backgroundColor?: ThemeColor }>`
  background-color: ${props =>
    props.theme.color(props.$backgroundColor || 'yellow.30')};
`;

export const BannerWrapper = styled(Container)`
  display: flex;
  justify-content: space-between;
`;

export const CopyContainer = styled.div`
  display: flex;
`;

export const Copy = styled(Space).attrs({
  $h: { size: 'sm', properties: ['margin-right'] },
  className: 'body-text spaced-text',
})`
  align-self: center;
`;

export const CloseButton = styled.button`
  margin: 0;
  padding: 0;
  color: ${props =>
    props.theme.color(
      'neutral.70'
    )}; /* This avoids the default blue links on iOS */
`;
