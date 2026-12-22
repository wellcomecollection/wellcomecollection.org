import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps, useState } from 'react';
import styled from 'styled-components';

import { ReadmeDecorator } from '@weco/cardigan/config/decorators';
import { Container } from '@weco/common/views/components/styled/Container';
import Space from '@weco/common/views/components/styled/Space';
import Tabs from '@weco/content/views/components/Tabs';
import Readme from '@weco/content/views/components/Tabs/README.mdx';

type WrapperProps = { $backgroundColor: 'white' | 'neutral.70' };
const Wrapper = styled(Space).attrs({
  $v: { size: 'md', properties: ['margin-bottom'] },
})<WrapperProps>`
  ${props =>
    props.$backgroundColor &&
    `background-color: ${props.theme.color(props.$backgroundColor)}`};
`;

type TabsProps = ComponentProps<typeof Tabs>;
type TabsContainerProps =
  | Pick<
      Extract<TabsProps, { tabBehaviour: 'navigate' }>,
      'tabBehaviour' | 'items' | 'isWhite' | 'hideBorder'
    >
  | Pick<
      Extract<TabsProps, { tabBehaviour: 'switch' }>,
      'tabBehaviour' | 'items' | 'isWhite' | 'hideBorder'
    >;

const TabsContainer = (props: TabsContainerProps) => {
  const [selectedTab, setSelectedTab] = useState(props.items[0].id);

  return (
    <Container>
      <Wrapper $backgroundColor={props.isWhite ? 'neutral.70' : 'white'}>
        {props.tabBehaviour === 'navigate' ? (
          <Tabs {...props} label="bla" currentSection={selectedTab} />
        ) : (
          <Tabs
            {...props}
            label="bla"
            selectedTab={selectedTab}
            setSelectedTab={setSelectedTab}
          />
        )}
      </Wrapper>
    </Container>
  );
};

const meta: Meta<typeof Tabs> = {
  title: 'Components/Tabs',
  component: Tabs,
  args: {
    tabBehaviour: 'switch',
    isWhite: false,
    hideBorder: false,
    items: [
      {
        id: 'all',
        text: 'All',
        url: '#one',
        dataGtmProps: {
          label: 'All',
        },
      },
      {
        id: 'slightly-longer',
        text: 'Slightly longer title to test with',
        url: '#two',
        dataGtmProps: {
          label: 'Slightly longer title to test with',
        },
      },
      {
        id: 'pictures',
        text: 'Pictures',
        url: '#three',
        dataGtmProps: {
          label: 'Pictures',
        },
      },
    ],
  },
  argTypes: {
    items: { table: { disable: true } },
    tabBehaviour: { table: { disable: true } },
    isWhite: { control: 'boolean', name: 'Is white' },
    hideBorder: { control: 'boolean', name: 'Hide border' },
  },
  parameters: {
    chromatic: { delay: 1000 },
  },
};

export default meta;

type Story = StoryObj<typeof Tabs>;

export const Basic: Story = {
  name: 'Tabs',
  render: args => (
    <ReadmeDecorator
      WrappedComponent={TabsContainer}
      args={args}
      Readme={Readme}
    />
  ),
};
