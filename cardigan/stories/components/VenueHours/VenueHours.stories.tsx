import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps, useEffect, useState } from 'react';

import { ReadmeDecorator } from '@weco/cardigan/config/decorators';
import { readingRoomImageUrl } from '@weco/cardigan/stories/data/images';
import { Venue } from '@weco/common/model/opening-hours';
import { galleriesVenue } from '@weco/common/test/fixtures/components/galleries-venue';
import VenueHours from '@weco/content/views/components/VenueHours';
import Readme from '@weco/content/views/components/VenueHours/README.mdx';

// Serve the image locally: Prismic re-encodes it on each request, which can
// make Chromatic flag a one-pixel difference
const venueWithLocalImage: Venue = {
  ...galleriesVenue,
  image: galleriesVenue.image && {
    ...galleriesVenue.image,
    contentUrl: readingRoomImageUrl,
    width: 3200,
    height: 1800,
    simpleCrops: {
      '16:9': { contentUrl: readingRoomImageUrl, width: 3200, height: 1800 },
    },
  },
};

const VenueHoursComponent = ({
  hasUnusualHours,
  venue,
}: {
  hasUnusualHours: boolean;
  venue: Venue;
}) => {
  const [completeVenue, setCompleteVenue] = useState(venue);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 1 * 24 * 60 * 60 * 1000);
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

  useEffect(() => {
    if (hasUnusualHours) {
      setCompleteVenue({
        ...venue,
        openingHours: {
          ...venue.openingHours,
          exceptional: [
            ...venue.openingHours.exceptional,
            {
              overrideDate: tomorrow,
              overrideType: 'other',
              opens: '00:00',
              closes: '00:00',
              isClosed: true,
            },
            {
              overrideDate: nextWeek,
              overrideType: 'other',
              opens: '00:00',
              closes: '00:00',
              isClosed: true,
            },
            {
              overrideDate: today,
              overrideType: 'other',
              opens: '00:00',
              closes: '00:00',
              isClosed: true,
            },
          ],
        },
      });
    } else {
      setCompleteVenue(venue);
    }
  }, [hasUnusualHours]);

  return <VenueHours venue={completeVenue} />;
};

const Template = (args: ComponentProps<typeof VenueHours>) => (
  <ReadmeDecorator
    WrappedComponent={VenueHoursComponent}
    args={args}
    Readme={Readme}
  />
);

const meta: Meta<typeof VenueHours> = {
  title: 'Components/VenueHours/VenueHours',
  component: VenueHours,
  args: {
    venue: venueWithLocalImage,
  },
  argTypes: {
    venue: {
      table: { disable: true },
    },
  },
};

export default meta;

type Story = StoryObj<typeof VenueHours>;

export const Basic: Story = {
  name: 'VenueHours',
  render: Template,
};
