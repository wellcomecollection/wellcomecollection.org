import { Meta, StoryObj } from '@storybook/react';
import { SyntheticEvent } from 'react';
import styled, { css } from 'styled-components';

import { ReadmeDecorator } from '@weco/cardigan/config/decorators';
import { eye } from '@weco/common/icons';
import { typography } from '@weco/common/utils/classnames';
import Button, {
  ButtonHierarchy,
  ButtonProps,
} from '@weco/common/views/components/Buttons';
import Readme from '@weco/common/views/components/Buttons/README.mdx';
import theme from '@weco/common/views/themes/default';

function getColor(color?: StoryProps['storyColors']) {
  switch (color) {
    case 'Yellow':
      return theme.buttonColors.yellowYellowBlack;
    case 'Green border':
      return theme.buttonColors.greenTransparentGreen;
    case 'White':
      return theme.buttonColors.whiteWhiteCharcoal;
    case 'White border':
      return theme.buttonColors.whiteTransparentWhite;
    case 'Danger':
      return theme.buttonColors.danger;
    case 'Default':
    default:
      return theme.buttonColors.default;
  }
}

const Wrapper = styled.div<{ $isOnDark: boolean }>`
  padding: 20px;

  ${props =>
    props.$isOnDark &&
    css`
      background-color: ${props.theme.color('neutral.70')};
    `}
`;

const meta: Meta<typeof Button> = {
  title: 'Components/Buttons/Basics/Button',
  component: Button,
};

export default meta;

type StoryProps = {
  showIcon: boolean;
  storyColors:
    'Default' | 'Green border' | 'Yellow' | 'White' | 'White border' | 'Danger';
};

type Story = StoryObj<ButtonProps & StoryProps>;
type SolidArgs = Exclude<ButtonProps, { variant: 'DropdownButton' }> &
  StoryProps;
type DropdownArgs = Extract<ButtonProps, { variant: 'DropdownButton' }> &
  StoryProps;

export const Basic: StoryObj<SolidArgs> = {
  name: 'Solid',
  args: {
    variant: 'ButtonSolid',
    size: 'medium',
    isIconAfter: false,
    isTextHidden: false,
    disabled: false,
    storyColors: 'Default',
    showIcon: true,
    hierarchy: 'primary',
    isOnDark: false,
    isDanger: false,
  },
  parameters: {
    docs: {
      description: {
        story:
          '`hierarchy`, `isOnDark` and `isDanger` set the brand colours. With no hierarchy, the preset picked in Colors decides.',
      },
    },
  },
  argTypes: {
    variant: {
      options: ['ButtonSolid', 'ButtonSolidLink'],
      control: { type: 'radio' },
      name: 'Variant',
    },
    size: {
      options: ['small', 'medium'],
      control: { type: 'radio' },
      name: 'Size',
    },
    isIconAfter: { control: 'boolean', name: 'Icon after text' },
    isTextHidden: { control: 'boolean', name: 'Text hidden' },
    disabled: { control: 'boolean', name: 'Disabled' },
    showIcon: { control: 'boolean', name: 'Show icon' },
    storyColors: {
      options: [
        'Default',
        'Green border',
        'Yellow',
        'White',
        'White border',
        'Danger',
      ],
      control: 'select',
      name: 'Colors',
    },
    hierarchy: {
      options: [undefined, 'primary', 'secondary', 'tertiary'],
      control: { type: 'radio' },
      name: 'Hierarchy',
    },
    isOnDark: { control: 'boolean', name: 'Is on dark background' },
    isDanger: { control: 'boolean', name: 'Is danger' },
  },
  render: (args: SolidArgs) => {
    const { showIcon, storyColors, ...restOfArgs } = args;
    const sharedProps = {
      ...restOfArgs,
      text: 'Click me',
      ariaLabel: 'Cardigan button example',
      icon: showIcon ? eye : undefined,
      colors: getColor(storyColors),
    };
    const buttonProps: ButtonProps =
      args.variant === 'ButtonSolidLink'
        ? { ...sharedProps, variant: 'ButtonSolidLink', link: '#' }
        : {
            ...sharedProps,
            variant: 'ButtonSolid',
            clickHandler: (e: SyntheticEvent<HTMLButtonElement>) => {
              e.preventDefault();
              window.alert("oh hello, i'm a button");
            },
          };

    return (
      <ReadmeDecorator
        WrappedComponent={Wrapper}
        args={{
          $isOnDark: !!storyColors?.includes('White') || !!args.isOnDark,
        }}
        Readme={Readme}
      >
        <Button {...buttonProps} />
      </ReadmeDecorator>
    );
  },
};

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
`;

const hierarchies: ButtonHierarchy[] = ['primary', 'secondary', 'tertiary'];

export const Hierarchy: Story = {
  name: 'Hierarchy',
  parameters: {
    docs: {
      description: {
        story:
          'Primary, secondary and tertiary buttons on light and dark backgrounds.',
      },
    },
  },
  render: () => (
    <>
      {[false, true].map(isOnDark => (
        <Wrapper key={String(isOnDark)} $isOnDark={isOnDark}>
          {hierarchies.map(hierarchy => (
            <Row key={hierarchy}>
              <Button
                variant="ButtonSolid"
                text={hierarchy}
                hierarchy={hierarchy}
                isOnDark={isOnDark}
              />
              <Button
                variant="ButtonSolid"
                text="Disabled"
                hierarchy={hierarchy}
                isOnDark={isOnDark}
                disabled
              />
              <Button
                variant="ButtonSolidLink"
                text="Link"
                link="#"
                icon={eye}
                hierarchy={hierarchy}
                isOnDark={isOnDark}
              />
            </Row>
          ))}
        </Wrapper>
      ))}
    </>
  ),
};

export const DropdownButton: StoryObj<DropdownArgs> = {
  name: 'Dropdown',
  args: {
    isOnDark: false,
    hasNoOptions: false,
    isTight: false,
    hierarchy: 'primary',
  },
  argTypes: {
    isOnDark: { control: 'boolean', name: 'Is on dark background' },
    hasNoOptions: { control: 'boolean', name: 'Has no options' },
    isTight: { control: 'boolean', name: 'Has a tighter dropdown menu' },
    hierarchy: {
      options: [undefined, 'primary', 'secondary', 'tertiary'],
      control: { type: 'radio' },
      name: 'Hierarchy',
    },
  },
  render: (args: DropdownArgs) => (
    <Wrapper
      className={typography('body', 'sm', 'regular')}
      $isOnDark={!!args.isOnDark}
    >
      <Button
        {...args}
        id="123"
        label="Dropdown"
        ariaLabel="Cardigan button example"
        variant="DropdownButton"
      >
        <span>Sign in to your library account</span>
      </Button>
    </Wrapper>
  ),
};
