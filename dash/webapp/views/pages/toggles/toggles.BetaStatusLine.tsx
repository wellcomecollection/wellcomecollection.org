import { FunctionComponent } from 'react';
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
  font-size: ${tokens.typography.fontSize.small};
  color: ${tokens.colors.text.secondary};
`;

const MESSAGES: Record<Exclude<BetaStatus, 'hidden' | 'own-choice'>, string> = {
  'preview-variant':
    "You're previewing the beta version in this browser, so you aren't counted.",
  'preview-control':
    "You're previewing the current version in this browser, so you aren't counted.",
  'opted-out': "You've opted out of all betas.",
  assigned: "You've been assigned to the beta.",
  'not-assigned': "You haven't been assigned to the beta.",
  'no-consent':
    "You can't be assigned to a beta, because analytics cookies aren't accepted in this browser.",
};

type BetaStatusLineProps = {
  test: PublishedBetaTest | undefined;
  hasOwnChoice: boolean;
  /** What to say when the browser's own choice for the flag overrides the beta */
  ownChoiceText: string;
  context: BetaContext;
};

const BetaStatusLine: FunctionComponent<BetaStatusLineProps> = ({
  test,
  hasOwnChoice,
  ownChoiceText,
  context,
}) => {
  const status = betaStatus({ test, hasOwnChoice, ...context });
  if (status === 'hidden') return null;

  const text = status === 'own-choice' ? ownChoiceText : MESSAGES[status];
  const isOptedOut = status === 'opted-out';
  const canOptOut = status === 'assigned' || status === 'not-assigned';

  return (
    <Line aria-live="polite">
      <span>{text}</span>
      {/* One button for both, so focus stays on it when its text changes */}
      {(isOptedOut || canOptOut) && (
        <ResetLink
          type="button"
          onClick={() => context.setOptedOut(!isOptedOut)}
        >
          {isOptedOut ? 'Opt back in' : 'Opt out of all betas'}
        </ResetLink>
      )}
    </Line>
  );
};

export default BetaStatusLine;
