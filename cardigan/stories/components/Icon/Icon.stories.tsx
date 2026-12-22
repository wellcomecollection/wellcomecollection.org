import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps, useEffect, useState } from 'react';

import { themeColors } from '@weco/cardigan/config/theme-colors';
import * as Icons from '@weco/common/icons';
import { typography } from '@weco/common/utils/classnames';
import Icon from '@weco/common/views/components/Icon';

type StoryProps = Omit<ComponentProps<typeof Icon>, 'icon'> & {
  icon: keyof typeof Icons;
};

const meta: Meta<StoryProps> = {
  title: 'Components/Icon',
  args: {
    icon: 'a11YVisual',
    rotate: 0,
    iconColor: 'neutral.70',
    matchText: false,
  },
  argTypes: {
    icon: { control: { type: 'select' }, options: Object.keys(Icons) },
    rotate: { control: 'number', name: 'Rotation (degrees)' },
    iconColor: {
      control: { type: 'select' },
      options: themeColors.map(c => c.name),
      name: 'Icon color',
    },
    matchText: { control: 'boolean', name: 'Match surrounding text size' },
    title: { table: { disable: true } },
    attrs: { table: { disable: true } },
    sizeOverride: { table: { disable: true } },
  },
};

export default meta;

type Story = StoryObj<StoryProps>;

const Template = (args: StoryProps) => {
  const { icon } = args;
  const [currentIcon, setCurrentIcon] = useState(icon);

  useEffect(() => {
    setCurrentIcon(icon);
  }, [icon]);

  return (
    <>
      {args.matchText ? (
        <span className={typography('body', 'xl', 'regular')}>
          <Icon {...args} icon={Icons[currentIcon]} />
          <span style={{ marginLeft: '5px' }}>Some text</span>
        </span>
      ) : (
        <div style={{ maxWidth: '50px' }}>
          <Icon {...args} icon={Icons[currentIcon]} />
        </div>
      )}
    </>
  );
};

export const Basic: Story = {
  name: 'Icon',
  render: Template,
};
