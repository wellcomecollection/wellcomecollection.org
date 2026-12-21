import {
  FunctionComponent,
  ReactNode,
  useEffect,
  useId,
  useState,
} from 'react';
import styled from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';
import { BetaHistoryLine } from '@weco/toggles';

type ToggleDatesProps = {
  dateCreated?: string;
  dateActivated?: string;
  /** What `dateActivated` means for this toggle, e.g. a phased flag only knows its latest phase */
  activatedLabel?: string;
  /** How a running beta's share has moved, if the flag has one */
  betaHistory?: BetaHistoryLine[];
  children: ReactNode;
};

const formatDate = (isoString: string): string => {
  // Display first 10 chars (YYYY-MM-DD format)
  return isoString.slice(0, 10);
};

const calculateTimeAgo = (isoString: string): string => {
  const now = new Date();
  const then = new Date(isoString);

  // Guard against invalid dates or unparseable strings
  if (isNaN(then.getTime())) {
    return 'invalid date';
  }

  const diffMs = now.getTime() - then.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Guard against clock skew or future dates
  if (diffDays < 0) {
    return 'invalid date';
  }

  const weeks = Math.round(diffDays / 7);

  if (weeks === 0) return 'less than a week ago';
  return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
};

const Tooltip = styled.div<{ $visible: boolean }>`
  position: absolute;
  bottom: calc(100% + 8px);

  /* From the title's left edge, so long beta lines don't run off the page */
  left: 0;
  background-color: ${tokens.colors.text.primary};
  color: ${tokens.colors.background.default};
  padding: ${tokens.spacing.xs} ${tokens.spacing.sm};
  border-radius: 4px;
  font-size: ${tokens.typography.fontSize.small};
  white-space: normal;
  pointer-events: none;
  opacity: ${props => (props.$visible ? 1 : 0)};
  visibility: ${props => (props.$visible ? 'visible' : 'hidden')};
  transition: opacity 200ms ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
  z-index: 10;

  &::after {
    content: '';
    position: absolute;
    top: 100%;
    left: ${tokens.spacing.md};
    width: 0;
    height: 0;
    border-left: 4px solid transparent;
    border-right: 4px solid transparent;
    border-top: 4px solid ${tokens.colors.text.primary};
  }

  div {
    line-height: 1.4;
    white-space: nowrap;
  }
`;

const HeadingWrapper = styled.div`
  position: relative;
  cursor: help;
  border-radius: ${tokens.borderRadius.small};

  &:focus-visible {
    outline: 2px solid ${tokens.colors.primary.dark};
    outline-offset: 2px;
  }
`;

const Dated: FunctionComponent<{ label: string; at: string }> = ({
  label,
  at,
}) => (
  <div>
    {label}: {formatDate(at)} ({calculateTimeAgo(at)})
  </div>
);

const ToggleDates: FunctionComponent<ToggleDatesProps> = ({
  dateCreated,
  dateActivated,
  activatedLabel = 'Activated',
  betaHistory = [],
  children,
}) => {
  // Hover and focus are tracked apart, so losing one doesn't hide the tooltip
  // while the other holds it open
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const showTooltip = (isHovered || isFocused) && !isDismissed;
  const tooltipId = useId();

  // On the document, so Escape works when hover opened it and focus is elsewhere
  useEffect(() => {
    if (!showTooltip) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsDismissed(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showTooltip]);

  if (!dateCreated && !dateActivated && betaHistory.length === 0) {
    return <>{children}</>;
  }

  return (
    // Focusable so keyboard users can read the dates too
    <HeadingWrapper
      tabIndex={0}
      aria-describedby={tooltipId}
      onMouseEnter={() => {
        setIsHovered(true);
        setIsDismissed(false);
      }}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => {
        setIsFocused(true);
        setIsDismissed(false);
      }}
      onBlurCapture={() => setIsFocused(false)}
    >
      {children}
      <Tooltip
        id={tooltipId}
        role="tooltip"
        aria-hidden={!showTooltip}
        $visible={showTooltip}
      >
        {dateCreated && <Dated label="Created" at={dateCreated} />}
        {dateActivated && <Dated label={activatedLabel} at={dateActivated} />}
        {betaHistory.map(line => (
          <Dated key={line.at} label={line.label} at={line.at} />
        ))}
        {betaHistory.length > 0 && (
          <div>Shares are of visitors who accept analytics cookies.</div>
        )}
      </Tooltip>
    </HeadingWrapper>
  );
};

export default ToggleDates;
