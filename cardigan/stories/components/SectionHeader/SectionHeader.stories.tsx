import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps } from 'react';

import { ReadmeDecorator } from '@weco/cardigan/config/decorators';
import SectionHeader from '@weco/content/views/components/SectionHeader';
import Readme from '@weco/content/views/components/SectionHeader/README.mdx';

const Template = (args: ComponentProps<typeof SectionHeader>) => (
  <ReadmeDecorator
    WrappedComponent={SectionHeader}
    args={args}
    Readme={Readme}
  />
);

const meta: Meta<typeof SectionHeader> = {
  title: 'Components/SectionHeader',
  component: SectionHeader,
  args: {
    title: 'You may have missed',
    gridSize: undefined,
  },
  argTypes: {
    title: { name: 'Title' },
    gridSize: { table: { disable: true } },
  },
};

export default meta;

type Story = StoryObj<typeof SectionHeader>;

export const Basic: Story = {
  name: 'SectionHeader',
  render: Template,
};
