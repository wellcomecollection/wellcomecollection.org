import { getCookie } from 'cookies-next';
import { Dispatch, FunctionComponent, SetStateAction } from 'react';
import styled from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';
import {
  betaHistory,
  betaShare,
  personalFeatureFlagValue,
  PublishedBetaTest,
  runningTestFor,
  TOGGLE_OFF_VALUE,
} from '@weco/toggles';

import BetaStatusLine, { BetaContext } from '../toggles.BetaStatusLine';
import Group from '../toggles.Group';
import {
  deleteCookieCustom,
  FeatureFlag,
  setFeatureFlagCookie,
  ToggleStates,
} from '../toggles.helpers';
import ToggleStarButton from '../toggles.StarButton';
import {
  ResetLink,
  TitleAndId,
  ToggleBadge,
  ToggleControls,
  ToggleHead,
  ToggleHeadingRow,
  ToggleId,
  ToggleInfo,
  ToggleList,
  ToggleListItem,
  ToggleRow,
  ToggleTitle,
} from '../toggles.styles';
import BetaTag from './ListOfToggles.BetaTag';
import CopyLinkIcon from './ListOfToggles.CopyLinkIcon';
import StatusBadge from './ListOfToggles.StatusBadge';
import ToggleDates from './ListOfToggles.ToggleDates';
import ToggleSwitch from './ListOfToggles.ToggleSwitch';

// Under the switch, on a line of its own
const PersonalSettingLine = styled.p`
  display: flex;
  flex-basis: 100%;
  flex-wrap: wrap;
  align-items: baseline;
  gap: ${tokens.spacing.sm};
  margin: 0;
  font-size: ${tokens.typography.fontSize.small};
  color: ${tokens.colors.text.secondary};
`;

type ListOfTogglesProps = {
  title: string;
  anchorId: string;
  description: string;
  emptyMessage?: string;
  onReset: () => void;
  featureFlags: FeatureFlag[];
  betaTests: PublishedBetaTest[];
  betaContext: BetaContext;
  toggleStates: ToggleStates;
  setToggleStates: Dispatch<SetStateAction<ToggleStates>>;
};

const ListOfToggles: FunctionComponent<ListOfTogglesProps> = ({
  title,
  anchorId,
  description,
  emptyMessage,
  onReset,
  featureFlags,
  betaTests,
  betaContext,
  toggleStates,
  setToggleStates,
}) => {
  const hasOverrides = featureFlags.some(
    flag => toggleStates[flag.id] !== flag.defaultValue
  );

  return (
    <Group
      id={anchorId}
      title={title}
      description={description}
      isEmpty={featureFlags.length === 0}
      emptyMessage={emptyMessage}
      reset={
        hasOverrides
          ? {
              label: 'Reset to defaults',
              ariaLabel: `Reset to defaults for ${title}`,
              onClick: onReset,
            }
          : undefined
      }
    >
      <ToggleList role="list">
        {featureFlags.map(toggle => {
          const isPublicOn = toggle.defaultValue === true;

          // An experimental flag can be turned off for yourself once it's
          // public, to see the version from before it was released
          const isExperimental = toggle.type === 'experimental';
          const isLockedOn = isPublicOn && !isExperimental;

          // Whether this browser has a personal setting to reset, which isn't
          // always visible in the switch (e.g. `off` on a flag that isn't public)
          const personalSetting = isExperimental
            ? getCookie(`toggle_${toggle.id}`)
            : undefined;
          const hasPersonalSetting =
            personalSetting === 'true' || personalSetting === TOGGLE_OFF_VALUE;
          const currentState = toggleStates[toggle.id];
          const isOn = isLockedOn
            ? true
            : (currentState ?? toggle.defaultValue) === true;
          const isSeeingPreReleaseVersion =
            isExperimental && isPublicOn && !isOn;
          const betaTest = runningTestFor(toggle.id, betaTests);
          const betaRunning = betaTest?.running;
          const ownCookie = getCookie(`toggle_${toggle.id}`) as
            string | undefined;
          const ownValue = personalFeatureFlagValue(toggle, ownCookie);

          return (
            <ToggleListItem key={toggle.id} id={`toggle-${toggle.id}`}>
              <ToggleRow>
                <ToggleHead>
                  <ToggleInfo>
                    <ToggleHeadingRow>
                      <TitleAndId>
                        <ToggleDates
                          dateCreated={toggle.dateCreated}
                          dateActivated={toggle.dateActivated}
                          betaHistory={betaHistory(betaTest)}
                        >
                          <ToggleTitle
                            as="h4"
                            style={{ display: 'inline' }}
                            aria-labelledby={`heading-${toggle.id}`}
                          >
                            <span id={`heading-${toggle.id}`}>
                              {toggle.title}
                            </span>
                          </ToggleTitle>
                        </ToggleDates>
                        <ToggleId>{toggle.id}</ToggleId>
                      </TitleAndId>
                      <CopyLinkIcon toggleId={toggle.id} title={toggle.title} />
                      <ToggleStarButton
                        toggleId={toggle.id}
                        title={toggle.title}
                      />
                    </ToggleHeadingRow>

                    <p
                      style={{
                        margin: `${tokens.spacing.xs} 0`,
                        color: tokens.colors.text.secondary,
                      }}
                    >
                      {toggle.description}
                    </p>

                    {toggle.documentationLink && (
                      <p style={{ margin: `${tokens.spacing.xs} 0` }}>
                        <a
                          href={toggle.documentationLink}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Documentation
                        </a>
                      </p>
                    )}
                    <BetaStatusLine
                      test={betaTest}
                      hasOwnChoice={ownCookie !== undefined}
                      ownChoiceLead={
                        ownValue === undefined
                          ? undefined
                          : `You've turned this ${ownValue ? 'on' : 'off'} for this browser.`
                      }
                      context={betaContext}
                    />
                  </ToggleInfo>
                  <ToggleBadge>
                    <StatusBadge
                      active={toggle.defaultValue}
                      activeLabel="Public"
                      inactiveLabel={
                        isExperimental ? 'Not yet public' : 'Internal'
                      }
                    />
                    {betaRunning && <BetaTag share={betaShare(betaRunning)} />}
                  </ToggleBadge>
                </ToggleHead>

                <ToggleControls>
                  <ToggleSwitch
                    id={`switch-${toggle.id}`}
                    checked={isOn}
                    disabled={isLockedOn}
                    onChange={checked => {
                      setFeatureFlagCookie(toggle, checked);
                      setToggleStates(prev => ({
                        ...prev,
                        [toggle.id]: checked,
                      }));
                    }}
                    label={isOn ? 'On' : 'Off'}
                    name={toggle.title}
                  />
                  {(hasPersonalSetting || isSeeingPreReleaseVersion) && (
                    <PersonalSettingLine>
                      {isSeeingPreReleaseVersion && (
                        <span>
                          You&apos;re seeing the version from before this was
                          released
                        </span>
                      )}
                      {hasPersonalSetting && (
                        <ResetLink
                          type="button"
                          aria-label={`Reset to default for ${toggle.title}`}
                          onClick={() => {
                            // This link disappears once used, so keep focus on the switch
                            document
                              .getElementById(`switch-${toggle.id}`)
                              ?.focus();
                            deleteCookieCustom(toggle.id);
                            setToggleStates(prev => ({
                              ...prev,
                              [toggle.id]: toggle.defaultValue,
                            }));
                          }}
                        >
                          Reset to default
                        </ResetLink>
                      )}
                    </PersonalSettingLine>
                  )}
                  {isLockedOn && (
                    <span
                      style={{
                        fontSize: tokens.typography.fontSize.small,
                        color: tokens.colors.text.secondary,
                      }}
                    >
                      (Public override)
                    </span>
                  )}
                </ToggleControls>
              </ToggleRow>
            </ToggleListItem>
          );
        })}
      </ToggleList>
    </Group>
  );
};

export default ListOfToggles;
