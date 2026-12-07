import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps } from 'react';

import { mockIIIFImagesUrls } from '@weco/cardigan/stories/data/mock-iiif-images';
import { ConceptImagesArray } from '@weco/content/hooks/useConceptImageUrls';
import ImageGridCard from '@weco/content/views/components/ImageGridCard';

type StoryProps = ComponentProps<typeof ImageGridCard> & {
  imageCount: number;
};

const meta: Meta<StoryProps> = {
  title: 'Components/Cards/ImageGridCard',
  component: ImageGridCard,
  argTypes: {
    images: { table: { disable: true } },
    linkProps: { table: { disable: true } },
    dataGtmProps: { table: { disable: true } },
    imageCount: {
      control: { type: 'range', min: 0, max: 4, step: 1 },
      description: 'Number of images to display (0-4)',
    },
  },
  parameters: {
    // Images fade in over 0.7s after a re-render triggered by onLoad, which
    // Chromatic's wait-for-images doesn't cover
    chromatic: { delay: 1000 },
    gridSizes: {
      s: [12],
      m: [6],
      l: [4],
      xl: [4],
    },
  },
};

export default meta;

type Story = StoryObj<StoryProps>;

export const Basic: Story = {
  name: 'ImageGridCard',
  args: {
    title: 'Photography',
    description:
      'The art and science of creating images using light and cameras',
    linkProps: {
      href: {
        pathname: '#',
        query: {
          conceptId: 'abc123',
        },
      },
    },
    imageCount: 4,
  },
  render: args => {
    const { imageCount = 4, ...componentProps } = args;
    const selectedImages = mockIIIFImagesUrls.slice(
      0,
      Math.max(0, Math.min(4, imageCount))
    );

    return (
      <ImageGridCard
        {...componentProps}
        images={selectedImages as ConceptImagesArray}
      />
    );
  },
};
