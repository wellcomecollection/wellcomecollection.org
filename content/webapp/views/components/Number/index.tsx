import { FunctionComponent, ReactElement } from 'react';
import styled from 'styled-components';

import { typography } from '@weco/common/utils/classnames';
import Space from '@weco/common/views/components/styled/Space';
import { PaletteColor } from '@weco/common/views/themes/config';

type Props = {
  number: number;
  backgroundColor?: PaletteColor;
};

const Wrapper = styled(Space)<{ $backgroundColor?: PaletteColor }>`
  background-color: ${props =>
    props.theme.color(
      props.$backgroundColor ? props.$backgroundColor : 'accent.purple'
    )};

  transform: rotateZ(-6deg);
  width: 24px;
  height: 24px;
  display: inline-flex;
  border-radius: 3px;
  align-items: center;
  justify-content: center;
`;

const NumberSpan = styled.span<{ $parentBackgroundColor?: PaletteColor }>`
  color: ${props =>
    props.theme.color(
      props.$parentBackgroundColor === 'yellow' ||
        props.$parentBackgroundColor === 'accent.salmon'
        ? 'neutral.70'
        : 'white'
    )};
  transform: rotateZ(6deg);
`;

const Number: FunctionComponent<Props> = ({
  number,
  backgroundColor,
}: Props): ReactElement<Props> => (
  <Wrapper
    data-component="number"
    as="span"
    className={typography('heading', 'sm', 'strong', 'brand')}
    $h={{ size: 'xs', properties: ['margin-left'] }}
    $backgroundColor={backgroundColor}
  >
    <NumberSpan $parentBackgroundColor={backgroundColor}>{number}</NumberSpan>
  </Wrapper>
);

export default Number;
