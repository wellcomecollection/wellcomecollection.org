import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps } from 'react';

import Pagination from '@weco/content/views/components/Pagination';

const Template = (args: ComponentProps<typeof Pagination>) => (
  <div
    style={{
      padding: '10px',
      backgroundColor: args.isOnDark ? 'black' : 'transparent',
      color: args.isOnDark ? 'white' : 'black',
    }}
  >
    <Pagination {...args} ariaLabel="Cardigan pagination" />
  </div>
);

const meta: Meta<typeof Pagination> = {
  title: 'Components/Pagination',
  component: Pagination,
  render: Template,
  argTypes: {
    totalPages: {
      name: 'Total pages',
      options: [5, 10, 250],
      control: { type: 'radio' },
    },
    isOnDark: { name: 'Is on dark background', control: 'boolean' },
    ariaLabel: { table: { disable: true } },
    isHiddenMobile: { table: { disable: true } },
  },
};

export default meta;

type Story = StoryObj<typeof Pagination>;

export const Start: Story = {
  name: 'Start',
  args: {
    totalPages: 10,
    isOnDark: false,
    isHiddenMobile: false,
  },
  argTypes: {
    totalPages: {
      name: 'Total pages',
      control: { type: 'select' },
      options: [1, 5, 10, 250],
    },
    isHiddenMobile: { table: { disable: true } },
  },
};

export const Midway: Story = {
  name: 'Midway or end',
  args: {
    totalPages: 10,
    isOnDark: false,
    isHiddenMobile: false,
  },
  argTypes: {
    isHiddenMobile: { table: { disable: true } },
  },
  parameters: {
    nextjs: {
      router: {
        query: {
          page: '5',
        },
      },
    },
  },
};
