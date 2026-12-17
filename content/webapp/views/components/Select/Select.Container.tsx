import { FunctionComponent, ReactElement } from 'react';
import styled, { css } from 'styled-components';

import { chevron } from '@weco/common/icons';
import { classNames, typography } from '@weco/common/utils/classnames';
import Icon from '@weco/common/views/components/Icon';
import Space from '@weco/common/views/components/styled/Space';

type StyledSelectProps = {
  $isPill?: boolean;
  $darkBg?: boolean;
};

const StyledSelect = styled.div.attrs({
  className: typography('body', 'sm', 'regular'),
})<StyledSelectProps>`
  position: relative;
  ${({ $isPill }) => $isPill && 'display: inline-block;'}

  .icon {
    position: absolute;
    pointer-events: none;
    ${props =>
      props.$isPill ? 'top: 4px; right: 10px;' : 'top: 6px; right: 6px;'};
  }

  select {
    font-family: inherit;
    font-weight: inherit;
    appearance: none;
    padding: 8px 42px 8px 16px;
    border: ${props => `1px solid
        ${props.theme.color(props.$darkBg ? 'neutral.300' : 'neutral.70')}`};
    border-radius: ${props =>
      props.$isPill ? 20 : props.theme.borderRadiusUnit}px;
    background-color: ${props =>
      props.theme.color(props.$darkBg ? 'neutral.70' : 'transparent')};
    color: ${props =>
      props.theme.color(
        props.$darkBg ? 'white' : 'neutral.70'
      )}; /* This avoids the default blue links on iOS */
    width: 100%;
    ${props => props.$isPill && 'line-height: 1;'}

    option {
      background-color: ${props => props.theme.color('white')};
      color: ${props => props.theme.color('neutral.70')};

      /* This allows Windows users to see <Select> dropdown options on a darkBg theme */
    }

    &::-ms-expand {
      display: none;
    }

    &:hover {
      ${props =>
        props.$isPill && !props.$darkBg
          ? css`
              background-color: ${props.theme.color('neutral.10')};
              text-decoration: underline;
            `
          : `box-shadow: ${props.theme.focusBoxShadow};`}
    }
  }
`;

const SelectLabel = styled.label`
  display: flex;
  align-items: center;
`;

const LabelContent = styled(Space).attrs<{ $hideLabel?: boolean }>(props => ({
  as: 'span',
  className: classNames({
    [typography('body', 'md', 'strong')]: true,
    'visually-hidden': !!props.$hideLabel,
  }),
  $h: { size: 'xs', properties: ['margin-right'] },
}))`
  white-space: nowrap;
`;

type Props = {
  label: string;
  hideLabel?: boolean;
  children: ReactElement<'select'>;
  isPill?: boolean;
  darkBg?: boolean;
};

const SelectContainer: FunctionComponent<Props> = ({
  label,
  hideLabel,
  children,
  isPill,
  darkBg,
}) => {
  return (
    <StyledSelect $isPill={isPill} $darkBg={darkBg}>
      <SelectLabel>
        <LabelContent $hideLabel={hideLabel}>{label}</LabelContent>
        {children}
      </SelectLabel>
      <Icon icon={chevron} />
    </StyledSelect>
  );
};

export default SelectContainer;
