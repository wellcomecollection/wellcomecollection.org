import { FunctionComponent } from 'react';
import styled from 'styled-components';

import { typography } from '@weco/common/utils/classnames';
import Space from '@weco/common/views/components/styled/Space';

const Wrapper = styled(Space).attrs({
  className: typography('body', 'md', 'strong'),
  $v: { size: 'sm', properties: ['padding-top', 'padding-bottom'] },
  $h: { size: 'sm', properties: ['padding-left', 'padding-right'] },
})`
  display: inline-block;
  border-left: 5px solid ${props => props.theme.color('yellow.30')};
`;

type Props = {
  text: string;
};

const Message: FunctionComponent<Props> = ({ text }) => (
  <Wrapper data-component="message">{text}</Wrapper>
);
export default Message;
