import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps } from 'react';

import { ReadmeDecorator } from '@weco/cardigan/config/decorators';
import {
  image as genericImage,
  icons,
} from '@weco/cardigan/stories/data/images';
import { smallText } from '@weco/cardigan/stories/data/text';
import TextAndImageOrIcons from '@weco/content/views/components/TextAndImageOrIcons';
import Readme from '@weco/content/views/components/TextAndImageOrIcons/README.mdx';

const Template = (args: ComponentProps<typeof TextAndImageOrIcons>) => (
  <TextAndImageOrIcons {...args} />
);

const meta: Meta<typeof TextAndImageOrIcons> = {
  title: 'Components/TextAndImageOrIcons',
  component: TextAndImageOrIcons,
  argTypes: {
    item: { table: { disable: true } },
  },
  render: args => (
    <ReadmeDecorator WrappedComponent={Template} args={args} Readme={Readme} />
  ),
};

export default meta;

type Story = StoryObj<typeof TextAndImageOrIcons>;

export const Icons: Story = {
  name: 'Text and icons',
  args: {
    item: {
      type: 'icons',
      icons,
      text: smallText(),
    },
  },
};

export const Image: Story = {
  name: 'Text and image',
  args: {
    item: {
      type: 'image',
      image: genericImage(),
      isZoomable: true,
      text: smallText(),
    },
  },
};
