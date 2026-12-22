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
  ToggleListItem,
  ToggleRow,
  ToggleTitle,
} from '../toggles.styles';
import BetaTag from './ListOfToggles.BetaTag';
import ShareLinks from './ListOfToggles.ShareLinks';
import { featureFlagSiteLinks } from './ListOfToggles.ShareLinks.helpers';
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

type ToggleProps = {
  toggle: FeatureFlag;
  betaTests: PublishedBetaTest[];
  betaContext: BetaContext;
  toggleStates: ToggleStates;
  setToggleStates: Dispatch<SetStateAction<ToggleStates>>;
  titleLevel?: 'h4' | 'h5';
};

const Toggle: FunctionComponent<ToggleProps> = ({
  toggle,
  betaTests,
  betaContext,
  toggleStates,
  setToggleStates,
  titleLevel = 'h4',
}) => {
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
  const isSeeingPreReleaseVersion = isExperimental && isPublicOn && !isOn;
  const betaTest = runningTestFor(toggle.id, betaTests);
  const betaRunning = betaTest?.running;
  const ownCookie = getCookie(`toggle_${toggle.id}`) as string | undefined;
  const ownValue = personalFeatureFlagValue(toggle, ownCookie);

  return (
    <ToggleListItem id={`toggle-${toggle.id}`}>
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
                    as={titleLevel}
                    style={{ display: 'inline' }}
                    aria-labelledby={`heading-${toggle.id}`}
                  >
                    <span id={`heading-${toggle.id}`}>{toggle.title}</span>
                  </ToggleTitle>
                </ToggleDates>
                <ToggleId>{toggle.id}</ToggleId>
              </TitleAndId>
              <ShareLinks
                toggleId={toggle.id}
                title={toggle.title}
                dashboardLink="enable"
                dashboardExplanation="Turns it on for whoever opens the link. Lasts a year, or until they reset it."
                siteLinks={featureFlagSiteLinks(toggle, Boolean(betaRunning))}
                noSiteLinksExplanation="It's public for everyone, so a link can't change it."
              />
              <ToggleStarButton toggleId={toggle.id} title={toggle.title} />
            </ToggleHeadingRow>

            <p
              style={{
                margin: `${tokens.spacing.xs} 0`,
                color: tokens.colors.text.secondary,
                fontSize: tokens.typography.fontSize.small,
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
              inactiveLabel={isExperimental ? 'Not yet public' : 'Internal'}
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
                  You&apos;re seeing the version from before this was released
                </span>
              )}
              {hasPersonalSetting && (
                <ResetLink
                  type="button"
                  aria-label={`Reset to default for ${toggle.title}`}
                  onClick={() => {
                    // This link disappears once used, so keep focus on the switch
                    document.getElementById(`switch-${toggle.id}`)?.focus();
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
};

export default Toggle;
