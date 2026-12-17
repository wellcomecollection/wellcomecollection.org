import { FunctionComponent } from 'react';
import styled from 'styled-components';

import SpacingComponent from '@weco/common/views/components/styled/SpacingComponent';
import SpacingSection from '@weco/common/views/components/styled/SpacingSection';
import { ThemeColor } from '@weco/common/views/themes/config';

const ColorSection = styled.div<{ $bgColor: ThemeColor }>`
  background-color: ${props => props.theme.color(props.$bgColor)};
  color: ${props => props.theme.color('white')};
`;

export const Spacing: FunctionComponent = () => {
  return (
    <ColorSection $bgColor="neutral.10">
      <SpacingSection>
        <ColorSection $bgColor="teal.40" style={{ minHeight: '200px' }}>
          Section
        </ColorSection>
      </SpacingSection>
      <SpacingSection>
        <ColorSection $bgColor="teal.40" style={{ minHeight: '200px' }}>
          Section
          <SpacingComponent>
            <ColorSection $bgColor="indigo.60" style={{ minHeight: '100px' }}>
              Component
            </ColorSection>
          </SpacingComponent>
          <SpacingComponent>
            <ColorSection $bgColor="indigo.60" style={{ minHeight: '100px' }}>
              Component
            </ColorSection>
          </SpacingComponent>
          <SpacingComponent>
            <ColorSection $bgColor="indigo.60" style={{ minHeight: '100px' }}>
              Component
            </ColorSection>
          </SpacingComponent>
        </ColorSection>
      </SpacingSection>
      <SpacingSection>
        <ColorSection $bgColor="teal.40" style={{ minHeight: '200px' }}>
          Section
        </ColorSection>
      </SpacingSection>
    </ColorSection>
  );
};
