import { Meta, StoryObj } from '@storybook/react';

import TextWithDot from '@weco/content/views/components/TextWithDot';

const meta: Meta<typeof TextWithDot> = {
  title: 'Components/TextWithDot',
  component: TextWithDot,
  args: {
    dotColor: 'neutral.70',
    text: 'This is some text',
  },
  argTypes: {
    text: { name: 'Text' },
    dotColor: {
      control: {
        type: 'select',
      },
      options: [
        'neutral.70',
        'indigo.60',
        'neutral.50',
        'teal.40',
        'orange.40',
        'neutral.20',
      ],
      name: 'Dot color',
    },
    className: { table: { disable: true } },
  },
};

export default meta;

type Story = StoryObj<typeof TextWithDot>;

export const Basic: Story = {
  name: 'TextWithDot',
  render: args => <TextWithDot {...args} />,
};
