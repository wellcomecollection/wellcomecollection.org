import { getCookie } from 'cookies-next';
import { Dispatch, FunctionComponent, SetStateAction } from 'react';
import styled, { css } from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';
import {
  assignedBetaPhase,
  betaHistory,
  betaShare,
  parseBetaAssignments,
  personalPhaseValue,
  phaseLadder,
  PhaseLadderStep,
  PublishedBetaTest,
  PublishedPhasedFlag,
  runningTestFor,
} from '@weco/toggles';

import BetaTag from './ListOfToggles/ListOfToggles.BetaTag';
import ShareLinks from './ListOfToggles/ListOfToggles.ShareLinks';
import { phasedFlagSiteLinks } from './ListOfToggles/ListOfToggles.ShareLinks.helpers';
import StatusBadge from './ListOfToggles/ListOfToggles.StatusBadge';
import ToggleDates from './ListOfToggles/ListOfToggles.ToggleDates';
import BetaStatusLine, { BetaContext } from './toggles.BetaStatusLine';
import Group from './toggles.Group';
import { deleteCookieCustom, setCookieCustom } from './toggles.helpers';
import ToggleStarButton from './toggles.StarButton';
import {
  ResetLink,
  TitleAndId,
  ToggleBadge,
  ToggleHead,
  ToggleHeadingRow,
  ToggleId,
  ToggleInfo,
  ToggleList,
  ToggleListItem,
  ToggleRow,
  ToggleTitle,
} from './toggles.styles';

const MARKER_SIZE = '18px';
const OPTION_PADDING = tokens.spacing.sm;

// Where a marker's circle sits inside its option, for drawing the line between
const MARKER_TOP = '3px';

const PhaseList = styled.fieldset`
  margin: 0;
  padding: 0;
  border: none;
  max-width: 640px;
`;

// The row of the phase this browser is on: green, or amber when a beta gave it
const selectedBackground = (props: {
  $isSelected: boolean;
  $isBeta: boolean;
}) => {
  if (!props.$isSelected) return undefined;
  return props.$isBeta
    ? tokens.colors.warning.light
    : tokens.colors.success.light;
};

const PhaseOption = styled.label<{
  $isSelected: boolean;
  $isBeta: boolean;
  $line?: 'active' | 'inactive';
}>`
  position: relative;
  display: grid;
  grid-template-columns: ${MARKER_SIZE} 1fr;
  column-gap: ${tokens.spacing.md};
  padding: ${OPTION_PADDING};
  border-radius: ${tokens.borderRadius.large};
  cursor: pointer;
  background: ${props => selectedBackground(props) ?? 'transparent'};

  &:hover {
    background: ${props =>
      selectedBackground(props) ?? tokens.colors.background.paper};
  }

  &:has(input:focus-visible) {
    outline: ${tokens.focus.outline};
    box-shadow: ${tokens.focus.boxShadow};
  }

  input {
    /* Visually hidden but still focusable/operable - the row carries the look */
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }

  /* Joins this phase's marker to the next one's */
  ${props =>
    props.$line &&
    css`
      &::after {
        content: '';
        position: absolute;

        /* Above the next option's background, which the line reaches into */
        z-index: 1;
        left: calc(${OPTION_PADDING} + (${MARKER_SIZE} / 2) - 1px);
        top: calc(${OPTION_PADDING} + ${MARKER_TOP} + ${MARKER_SIZE});
        bottom: calc(-${OPTION_PADDING} - ${MARKER_TOP});
        width: 2px;
        background: ${
          props.$line === 'active'
            ? tokens.colors.success.main
            : tokens.colors.border.default
        };
      }
    `}
`;

const PhaseMarker = styled.span<{
  $state: PhaseLadderStep['state'];
  $isBeta: boolean;
}>`
  position: relative;
  z-index: 2;
  box-sizing: border-box;
  width: ${MARKER_SIZE};
  height: ${MARKER_SIZE};
  margin-top: ${MARKER_TOP};
  border-radius: 50%;
  border: 2px solid
    ${props => {
      if (props.$state === 'inactive') return tokens.colors.border.default;
      return props.$isBeta
        ? tokens.colors.warning.main
        : tokens.colors.success.main;
    }};
  background: ${props => {
    switch (props.$state) {
      case 'current':
        return props.$isBeta
          ? tokens.colors.warning.main
          : tokens.colors.success.main;
      case 'included':
        return tokens.colors.success.light;
      default:
        return tokens.colors.background.default;
    }
  }};
`;

const PhaseLabel = styled.span`
  font-weight: 600;
`;

const PhaseDescription = styled.span`
  display: block;
  font-size: ${tokens.typography.fontSize.small};
  color: ${tokens.colors.text.secondary};
`;

// Flat, and a notch darker than the selected row it can sit on
const PublicTag = styled.span`
  margin-left: calc(${tokens.spacing.sm} + ${tokens.spacing.xs});
  padding: 1px 8px;
  border-radius: ${tokens.borderRadius.small};
  background: ${tokens.colors.success.tint};
  color: ${tokens.colors.success.text};
  font-size: ${tokens.typography.fontSize.small};
  font-weight: 600;
  vertical-align: 1px;
`;

const BetaPhaseTag = styled(PublicTag)<{ $isOnBetaRow: boolean }>`
  background: ${props =>
    props.$isOnBetaRow
      ? tokens.colors.warning.tint
      : tokens.colors.warning.light};
  color: ${tokens.colors.warning.text};
`;

type PhasedFlagsProps = {
  phasedFlags: PublishedPhasedFlag[];
  betaTests: PublishedBetaTest[];
  betaAssignments: ReturnType<typeof parseBetaAssignments>;
  betaContext: BetaContext;
  betaPreviews: Record<string, string>;
  phasedFlagStates: Record<string, string>;
  setPhasedFlagStates: Dispatch<SetStateAction<Record<string, string>>>;
  onReset: () => void;
};

const PhasedFlags: FunctionComponent<PhasedFlagsProps> = ({
  phasedFlags,
  betaTests,
  betaAssignments,
  betaContext,
  betaPreviews,
  phasedFlagStates,
  setPhasedFlagStates,
  onReset,
}) => (
  <Group
    id="phased-flags"
    title="Phased flags"
    description="Like a feature flag, but with an ordered set of phases instead of on/off - selecting a phase always includes every phase before it."
    isEmpty={phasedFlags.length === 0}
    reset={
      Object.keys(phasedFlagStates).length > 0
        ? {
            label: 'Reset all phases to defaults',
            ariaLabel: 'Reset all phases to defaults for phased flags',
            onClick: onReset,
          }
        : undefined
    }
  >
    <ToggleList role="list">
      {phasedFlags.map(flag => {
        const publicPhase = flag.phases.find(
          phase => phase.id === flag.defaultPhase
        );

        // Distinct from the selected step happening to be the public one -
        // this tracks whether an override cookie actually exists, so an
        // explicit pin to the public phase doesn't look identical to never
        // having overridden it at all.
        const hasOverride = flag.id in phasedFlagStates;
        const betaTest = runningTestFor(flag.id, betaTests);
        const personal = personalPhaseValue(flag, phasedFlagStates[flag.id]);

        // The request function counts any cookie for the flag as the browser's
        // own choice, even a value the site ignores
        const hasOwnCookie = getCookie(`toggle_${flag.id}`) !== undefined;

        // In the request function's order: a preview, then the browser's own
        // choice, then the assignment
        const betaPhase = assignedBetaPhase(
          flag,
          betaTest,
          betaAssignments,
          betaPreviews,
          hasOwnCookie
        );
        const steps = phaseLadder(flag, betaPhase ?? personal);

        const select = (stepId: string) => {
          setCookieCustom(flag.id, stepId);
          setPhasedFlagStates(prev => ({ ...prev, [flag.id]: stepId }));
        };
        const reset = () => {
          // The reset link disappears once used, so keep focus in the phases:
          // on the public phase, or the first one when none is public yet
          document
            .getElementById(
              `phase-${flag.id}-${flag.defaultPhase ?? steps[0].id}`
            )
            ?.focus();
          deleteCookieCustom(flag.id);
          setPhasedFlagStates(prev => {
            const next = { ...prev };
            delete next[flag.id];
            return next;
          });
        };

        return (
          <ToggleListItem key={flag.id} id={`toggle-${flag.id}`}>
            <ToggleRow>
              <ToggleHead>
                <ToggleInfo>
                  <ToggleHeadingRow>
                    <TitleAndId>
                      <ToggleDates
                        dateCreated={flag.dateCreated}
                        dateActivated={flag.dateActivated}
                        activatedLabel="Latest phase public"
                        betaHistory={betaHistory(betaTest)}
                      >
                        <ToggleTitle as="h4" style={{ display: 'inline' }}>
                          <span id={`heading-${flag.id}`}>{flag.title}</span>
                        </ToggleTitle>
                      </ToggleDates>
                      <ToggleId>{flag.id}</ToggleId>
                    </TitleAndId>
                    <ShareLinks
                      toggleId={flag.id}
                      title={flag.title}
                      dashboardLink="anchor"
                      dashboardExplanation="Takes you to this flag, without turning it on."
                      siteLinks={phasedFlagSiteLinks(
                        flag,
                        Boolean(betaTest?.running)
                      )}
                    />
                    <ToggleStarButton toggleId={flag.id} title={flag.title} />
                  </ToggleHeadingRow>

                  <p
                    style={{
                      margin: `${tokens.spacing.xs} 0`,
                      color: tokens.colors.text.secondary,
                      fontSize: tokens.typography.fontSize.small,
                    }}
                  >
                    {flag.description}
                  </p>

                  {flag.documentationLink && (
                    <p style={{ margin: `${tokens.spacing.xs} 0` }}>
                      <a
                        href={flag.documentationLink}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Documentation
                      </a>
                    </p>
                  )}

                  <BetaStatusLine
                    test={betaTest}
                    hasOwnChoice={hasOwnCookie}
                    ownChoiceLead={
                      personal === undefined
                        ? undefined
                        : personal === null
                          ? "You've turned this off for this browser."
                          : `You've chosen ${flag.phases.find(phase => phase.id === personal)?.label ?? personal} for this browser.`
                    }
                    context={betaContext}
                  />
                  {hasOverride && (
                    <p style={{ margin: `${tokens.spacing.xs} 0` }}>
                      <ResetLink
                        type="button"
                        onClick={reset}
                        aria-label={`Reset to default for ${flag.title}`}
                      >
                        Reset to default
                      </ResetLink>
                    </p>
                  )}
                </ToggleInfo>
                <ToggleBadge>
                  <StatusBadge
                    active={flag.defaultPhase !== null}
                    activeLabel={`Public: ${publicPhase?.label ?? flag.defaultPhase}`}
                    inactiveLabel="Not yet public"
                  />
                  {betaTest?.running && (
                    <BetaTag
                      share={betaShare(betaTest.running)}
                      phaseLabel={
                        flag.phases.find(phase => phase.id === betaTest.value)
                          ?.label ?? betaTest.value
                      }
                    />
                  )}
                </ToggleBadge>
              </ToggleHead>

              <PhaseList aria-labelledby={`heading-${flag.id}`}>
                {steps.map(step => {
                  const isSelected = step.state === 'current';
                  const isBeta = step.id === betaPhase;

                  return (
                    <PhaseOption
                      key={step.id}
                      $isSelected={isSelected}
                      $isBeta={isBeta}
                      $line={step.line}
                    >
                      <PhaseMarker $state={step.state} $isBeta={isBeta} />
                      <span>
                        <PhaseLabel>{step.label}</PhaseLabel>
                        {step.id === flag.defaultPhase && (
                          <PublicTag>Public</PublicTag>
                        )}
                        {step.id === betaTest?.value && betaTest.running && (
                          <BetaPhaseTag $isOnBetaRow={isBeta}>
                            In beta
                          </BetaPhaseTag>
                        )}
                        {step.description && (
                          <PhaseDescription>
                            {step.description}
                          </PhaseDescription>
                        )}
                      </span>
                      <input
                        id={`phase-${flag.id}-${step.id}`}
                        type="radio"
                        name={`phase-${flag.id}`}
                        checked={isSelected}
                        onChange={() => select(step.id)}
                        // A change event doesn't fire for the step that's
                        // already selected, so pin the public one on click
                        onClick={() => {
                          if (isSelected && !hasOverride) select(step.id);
                        }}
                      />
                    </PhaseOption>
                  );
                })}
              </PhaseList>
            </ToggleRow>
          </ToggleListItem>
        );
      })}
    </ToggleList>
  </Group>
);

export default PhasedFlags;
