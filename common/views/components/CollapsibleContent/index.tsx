import { IconActionPlusCircle } from '@wellcometrust/wellcome-icons';
import {
  FunctionComponent,
  PropsWithChildren,
  useEffect,
  useState,
} from 'react';
import styled from 'styled-components';

import { useAppContext } from '@weco/common/contexts/AppContext';
import { plus } from '@weco/common/icons';
import { useFeatureFlags } from '@weco/common/server-data/Context';
import { typography } from '@weco/common/utils/classnames';
import Icon from '@weco/common/views/components/Icon';
import Space from '@weco/common/views/components/styled/Space';
const IconContainer = styled.div<{
  $darkTheme?: boolean;
  $showBrandIcons?: boolean;
}>`
  .icon {
    transition: transform ${props => props.theme.transitionProperties};

    /* The brand icon is a circled plus, so only the legacy plus needs a
    circle drawn round it */
    ${props =>
      !props.$showBrandIcons &&
      `
      border-radius: 50%;
      border: 2px solid
        ${props.theme.color(props.$darkTheme ? 'blue.30' : 'black')};
      width: 20px;
      height: 20px;
    `}
  }
`;

const Control = styled.button.attrs({
  className: typography('body', 'md', 'strong'),
})`
  color: inherit;
  display: flex;
  align-items: center;
  line-height: 1;
  cursor: pointer;
  padding: 0;
`;

const ControlText = styled.span<{ $darkTheme?: boolean }>`
  color: ${props =>
    props.$darkTheme ? props.theme.color('white') : undefined};
  text-decoration: underline;
  font-weight: normal;
  margin: 0;
`;

const Content = styled(Space).attrs({
  $h: { size: 'xs', properties: ['padding-left'] },
})<{
  $hidden: boolean;
  $darkTheme?: boolean;
  $showBrandIcons?: boolean;
}>`
  color: ${props =>
    props.$darkTheme ? props.theme.color('white') : undefined};
  display: ${props => (props.$hidden ? 'none' : 'block')};

  /* To match the width of the .icon above */
  margin-left: ${props => (props.$showBrandIcons ? '24px' : '20px')};
`;

type Props = PropsWithChildren<{
  id: string;
  darkTheme?: boolean;
  controlText: {
    defaultText: string;
    contentShowingText?: string;
  };
}>;

const CollapsibleContent: FunctionComponent<Props> = ({
  id,
  darkTheme,
  controlText,
  children,
}: Props) => {
  const { isEnhanced } = useAppContext();
  const { brandIcons: showBrandIcons } = useFeatureFlags();
  const [showContent, setShowContent] = useState(true);
  useEffect(() => {
    setShowContent(false);
  }, []);

  return (
    <div data-component="collapsible-content">
      {isEnhanced && (
        <Control
          aria-controls={id}
          aria-expanded={showContent}
          onClick={() => {
            setShowContent(!showContent);
          }}
        >
          <Space as="span" $h={{ size: 'xs', properties: ['margin-right'] }}>
            <IconContainer
              $darkTheme={darkTheme}
              $showBrandIcons={showBrandIcons}
            >
              <Icon
                iconColor={darkTheme ? 'blue.30' : undefined}
                icon={plus}
                brandIcon={IconActionPlusCircle}
                rotate={showContent ? 45 : undefined}
              />
            </IconContainer>
          </Space>
          <ControlText $darkTheme={darkTheme}>
            {showContent
              ? controlText.contentShowingText || controlText.defaultText
              : controlText.defaultText}
          </ControlText>
        </Control>
      )}
      <Content
        id={id}
        aria-hidden={!showContent}
        $hidden={!showContent}
        $darkTheme={darkTheme}
        $showBrandIcons={showBrandIcons}
      >
        <Space
          $v={{ size: 'md', properties: ['margin-top'] }}
          $h={{ size: 'xs', properties: ['padding-right'] }}
          style={{ display: 'flex' }}
        >
          <div className="body-text spaced-text">{children}</div>
        </Space>
      </Content>
    </div>
  );
};

export default CollapsibleContent;
