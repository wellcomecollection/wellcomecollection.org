import { FunctionComponent } from 'react';
import styled from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';

// Flat and square-cornered, so it doesn't read as a button
const Badge = styled.span<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: ${tokens.spacing.xs};
  padding: 3px 9px;
  border-radius: ${tokens.borderRadius.small};
  background: ${props =>
    props.$active
      ? tokens.colors.success.light
      : tokens.colors.background.section};
  font-size: ${tokens.typography.fontSize.small};
  font-weight: 600;
  color: ${props =>
    props.$active ? tokens.colors.success.text : tokens.colors.text.secondary};
`;

// A filled circle when active and an empty one when not, so the state shows in
// the shape as well as the colour
const Dot: FunctionComponent<{ $active: boolean }> = ({ $active }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    {$active ? (
      <circle cx="7" cy="7" r="6" fill="currentColor" />
    ) : (
      <circle
        cx="7"
        cy="7"
        r="5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    )}
  </svg>
);

type StatusBadgeProps = {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
};

const StatusBadge: FunctionComponent<StatusBadgeProps> = ({
  active,
  activeLabel = 'On',
  inactiveLabel = 'Off',
}) => {
  return (
    <Badge $active={active}>
      <Dot $active={active} />
      <span>{active ? activeLabel : inactiveLabel}</span>
    </Badge>
  );
};

export default StatusBadge;
