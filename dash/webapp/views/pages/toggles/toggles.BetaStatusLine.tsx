import { FunctionComponent, useEffect, useRef } from 'react';
import styled from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';
import {
  betaStatus,
  BetaStatus,
  parseBetaAssignments,
  PublishedBetaTest,
} from '@weco/toggles';

import { ResetLink } from './toggles.styles';

/** What every flag's beta line needs to know about this browser. */
export type BetaContext = {
  assignments: ReturnType<typeof parseBetaAssignments>;
  previews: Record<string, string>;
  isOptedOut: boolean;
  isKiosk: boolean;
  consent: boolean | undefined;
  setOptedOut: (isOptedOut: boolean) => void;
};

const Line = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: ${tokens.spacing.sm};
  margin: ${tokens.spacing.xs} 0;
  color: ${tokens.colors.text.primary};
`;

const LineButton = styled(ResetLink)`
  font-size: inherit;
`;

// The bold lead says where this browser stands, the rest says why
type Message = { lead: string; rest?: string };

const MESSAGES: Record<
  Exclude<BetaStatus, 'hidden' | 'own-choice'>,
  Message
> = {
  'preview-variant': {
    lead: "You're previewing the beta version in this browser,",
    rest: "so you aren't counted.",
  },
  // Not "the current version": the browser's own flag cookie still applies
  'preview-control': {
    lead: "You're previewing without the beta in this browser,",
    rest: "so you aren't counted.",
  },
  'opted-out': { lead: "You've opted out of all betas." },
  assigned: { lead: "You've been assigned to the beta." },
  'not-assigned': { lead: "You haven't been assigned to the beta." },
  'no-consent': {
    lead: "You can't be assigned to a beta,",
    rest: "because analytics cookies aren't accepted in this browser.",
  },
  // Nothing more, as we can't tell why
  unknown: { lead: "You haven't been assigned to the beta." },
};

type BetaStatusLineProps = {
  test: PublishedBetaTest | undefined;
  hasOwnChoice: boolean;
  /**
   * How to describe the browser's own choice, e.g. "You've chosen Phase 2 for
   * this browser.", or nothing for a cookie value the site ignores
   */
  ownChoiceLead?: string;
  context: BetaContext;
};

const BetaStatusLine: FunctionComponent<BetaStatusLineProps> = ({
  test,
  hasOwnChoice,
  ownChoiceLead,
  context,
}) => {
  const status = betaStatus({ test, hasOwnChoice, ...context });
  const isOptedOut = status === 'opted-out';
  const canOptOut = status === 'assigned' || status === 'not-assigned';
  const hasButton = isOptedOut || canOptOut;

  // Opting back in can leave a line with no button, so focus moves to the line
  // rather than being lost with the button
  const lineRef = useRef<HTMLParagraphElement>(null);
  const wasClicked = useRef(false);
  useEffect(() => {
    if (wasClicked.current && !hasButton) lineRef.current?.focus();
    wasClicked.current = false;
  }, [status, hasButton]);

  if (status === 'hidden') return null;

  const { lead, rest } =
    status === 'own-choice'
      ? {
          // The request function counts any value, even one the site ignores
          lead:
            ownChoiceLead ?? 'This browser has its own setting for this flag.',
          rest: 'That overrides the beta.',
        }
      : MESSAGES[status];

  return (
    <Line aria-live="polite" ref={lineRef} tabIndex={-1}>
      <span>
        <strong>{lead}</strong>
        {rest && ` ${rest}`}
      </span>
      {/* One button for both, so focus stays on it when its text changes */}
      {hasButton && (
        <LineButton
          type="button"
          onClick={() => {
            wasClicked.current = true;
            context.setOptedOut(!isOptedOut);
          }}
        >
          {isOptedOut ? 'Opt back in' : 'Opt out of all betas'}
        </LineButton>
      )}
    </Line>
  );
};

export default BetaStatusLine;
