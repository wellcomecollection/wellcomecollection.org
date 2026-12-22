import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps, FunctionComponent } from 'react';

import { themeColors } from '@weco/cardigan/config/theme-colors';
import LLShape from '@weco/common/views/components/LLShape';

type StoryProps = ComponentProps<typeof LLShape>;

const meta: Meta<StoryProps> = {
  title: 'Components/LLShape',
  component: LLShape,
  args: {
    color: 'neutral.70',
  },
  argTypes: {
    color: {
      name: 'Color',
      control: 'select',
      options: themeColors.map(c => c.name),
    },
    styles: {
      table: { disable: true },
    },
  },
};

export default meta;

type Story = StoryObj<StoryProps>;

const LLShapeStory: FunctionComponent<StoryProps> = args => {
  return (
    <div style={{ maxWidth: '400px' }}>
      <LLShape {...args} />
    </div>
  );
};

export const Basic: Story = {
  name: 'LLShape',
  render: args => <LLShapeStory {...args} />,
};
