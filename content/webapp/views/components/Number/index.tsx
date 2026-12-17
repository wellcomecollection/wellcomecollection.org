import { FunctionComponent, ReactElement } from 'react';
import styled from 'styled-components';

import { typography } from '@weco/common/utils/classnames';
import Space from '@weco/common/views/components/styled/Space';
import { ThemeColor } from '@weco/common/views/themes/config';

type Props = {
  number: number;
  backgroundColor?: ThemeColor;
};

const Wrapper = styled(Space)<{ $backgroundColor?: ThemeColor }>`
  background-color: ${props =>
    props.theme.color(
      props.$backgroundColor ? props.$backgroundColor : 'neutral.50'
    )};

  transform: rotateZ(-6deg);
  width: 24px;
  height: 24px;
  display: inline-flex;
  border-radius: 3px;
  align-items: center;
  justify-content: center;
`;

const NumberSpan = styled.span<{ $parentBackgroundColor?: ThemeColor }>`
  color: ${props =>
    props.theme.color(
      props.$parentBackgroundColor === 'yellow.30' ||
        props.$parentBackgroundColor === 'orange.40'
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
