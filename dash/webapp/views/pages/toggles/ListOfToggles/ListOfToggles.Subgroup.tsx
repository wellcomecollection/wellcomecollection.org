import { FunctionComponent, ReactNode } from 'react';
import styled from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';

const Wrapper = styled.div`
  margin-top: ${tokens.spacing.md};

  & + & {
    margin-top: ${tokens.spacing.lg};
  }
`;

// Runs the full width of the group's box, out into its padding
const Heading = styled.h4`
  margin: 0 -${tokens.spacing.lg};
  font-size: ${tokens.typography.fontSize.small};
`;

const Button = styled.button`
  display: flex;
  align-items: center;
  gap: ${tokens.spacing.sm};
  width: 100%;
  min-height: 44px;
  padding: ${tokens.spacing.sm} ${tokens.spacing.lg};
  border: 0;
  background: ${tokens.colors.background.section};
  color: ${tokens.colors.text.primary};
  font-family: ${tokens.typography.fontFamily};
  font-size: inherit;
  font-weight: 700;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: ${tokens.colors.background.sectionDark};
  }

  &:focus-visible {
    outline: ${tokens.focus.outline};
    box-shadow: ${tokens.focus.boxShadow};
  }
`;

const Chevron = styled.svg<{ $isOpen: boolean }>`
  flex: none;
  transform: rotate(${props => (props.$isOpen ? '90deg' : '0deg')});
  transition: transform 150ms ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Count = styled.span`
  font-weight: 400;
  color: ${tokens.colors.text.secondary};
`;

const ChangedTag = styled.span`
  margin-left: auto;
  padding: 2px ${tokens.spacing.sm};
  border-radius: ${tokens.borderRadius.small};
  background: ${tokens.colors.warning.tint};
  color: ${tokens.colors.warning.text};
  font-size: ${tokens.typography.fontSize.xsmall};
  font-weight: 600;
`;

// The band already separates the first flag from what's above it
const Panel = styled.div`
  > ul > li:first-child {
    margin-top: 0;
    border-top: 0;
  }
`;

type SubgroupProps = {
  id: string;
  title: string;
  count: number;
  /** Only shown while closed, so a flag left on doesn't go unnoticed */
  changedCount: number;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
};

const Subgroup: FunctionComponent<SubgroupProps> = ({
  id,
  title,
  count,
  changedCount,
  isOpen,
  onToggle,
  children,
}) => {
  const panelId = `${id}-panel`;

  return (
    <Wrapper>
      <Heading>
        <Button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <Chevron
            $isOpen={isOpen}
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden="true"
          >
            <path d="M9 6l6 6-6 6" />
          </Chevron>
          {title}
          <Count>({count})</Count>
          {!isOpen && changedCount > 0 && (
            <ChangedTag>{changedCount} changed</ChangedTag>
          )}
        </Button>
      </Heading>
      <Panel id={panelId} hidden={!isOpen}>
        {children}
      </Panel>
    </Wrapper>
  );
};

export default Subgroup;
