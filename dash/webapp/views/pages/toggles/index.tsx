import Head from 'next/head';
import { FunctionComponent, useEffect, useRef, useState } from 'react';

import { pluralise } from '@weco/dash/utils/formatting';
import Header from '@weco/dash/views/components/Header';
import {
  PageContainer,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@weco/dash/views/components/PageLayout';
import { tokens } from '@weco/dash/views/themes/tokens';

import { useClosedSubgroups } from './hooks/useClosedSubgroups';
import {
  MESSAGE_TIMEOUT_MS,
  useFloatingMessage,
} from './hooks/useFloatingMessage';
import { useToggleActions } from './hooks/useToggleActions';
import { useTogglesData } from './hooks/useTogglesData';
import ListOfToggles from './ListOfToggles';
import { BetaContext } from './toggles.BetaStatusLine';
import { setFeatureFlagCookie } from './toggles.helpers';
import Modes from './toggles.Modes';
import PhasedFlags from './toggles.PhasedFlags';
import ResetIcon from './toggles.ResetIcon';
import { ToggleStarProvider } from './toggles.StarContext';
import {
  MessageBox,
  MessageClose,
  MessageRegion,
  MessageTimer,
  RESET_BUTTON_HEIGHT,
  ResetButton,
  SearchInput,
  Section,
  SectionHeading,
  SectionInner,
  TableOfContentsList,
  TableOfContentsSublist,
} from './toggles.styles';
import { filterToggles } from './utils/filterToggles';

const TogglesPage: FunctionComponent = () => {
  const { message, setMessage, messageKey } = useFloatingMessage();
  const {
    featureFlags,
    phasedFlags,
    betaTests,
    betaAssignments,
    betaPreviews,
    consent,
    modes,
    toggleStates,
    setToggleStates,
    phasedFlagStates,
    setPhasedFlagStates,
    modeStates,
    setModeStates,
    starredIds,
    handleToggleStar,
  } = useTogglesData(setMessage);
  const {
    resetFlagGroup,
    resetPhasedFlags,
    resetModes,
    resetEverything,
    removeAllToggles,
  } = useToggleActions({
    featureFlags,
    phasedFlags,
    modes,
    toggleStates,
    setToggleStates,
    setPhasedFlagStates,
    setModeStates,
    setMessage,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const subgroupState = useClosedSubgroups(searchQuery);
  const [hashToScroll, setHashToScroll] = useState<string>();

  const {
    generalFeatureFlags,
    permanentFeatureFlags,
    digitalTeamSubgroups,
    experimentalFeatureFlags,
    stageFeatureFlags,
    filteredPhasedFlags,
    filteredModes,
    hasPermanent,
    hasWorkInProgress,
    totalResults,
  } = filterToggles({ featureFlags, phasedFlags, modes }, searchQuery);

  // A closed subgroup holding the target opens first, so the scroll waits for
  // the next render
  const goToHash = () => {
    const hash = window.location.hash;
    if (!hash) return;

    const target = hash.slice(1);
    const subgroup = digitalTeamSubgroups.find(group =>
      group.featureFlags.some(flag => target === `toggle-${flag.id}`)
    );
    if (subgroup) subgroupState.reveal(subgroup.id);

    setHashToScroll(hash);
  };

  // The listener is only added once, so it calls whichever goToHash is newest
  const goToHashRef = useRef(goToHash);
  goToHashRef.current = goToHash;

  // Scroll to hash anchor after data loads (sections aren't in the DOM on first render)
  useEffect(() => {
    if (featureFlags.length === 0) return;
    goToHash();
  }, [featureFlags]);

  // Also when the hash changes on the open page, e.g. a pasted link or the
  // browser's Back, which can't scroll to a flag in a closed subgroup itself
  useEffect(() => {
    const onHashChange = () => goToHashRef.current();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!hashToScroll) return;
    document.querySelector(hashToScroll)?.scrollIntoView();
    setHashToScroll(undefined);
  }, [hashToScroll]);

  // Starring is only useful once you can actually see the widget it feeds -
  // toggleStates reflects this user's own cookie override, or the public
  // default if they haven't set one.
  const toggleWidgetEnabled = toggleStates['toggleWidget'] ?? false;
  const isKiosk = Boolean(modeStates['kioskMode']);
  const isOptedOut = Boolean(toggleStates['betaTestsExempt']);
  const exemptFlag = featureFlags.find(flag => flag.id === 'betaTestsExempt');
  const betaContext: BetaContext = {
    assignments: betaAssignments,
    previews: betaPreviews,
    isOptedOut,
    isKiosk,
    consent,
    setOptedOut: optOut => {
      if (!exemptFlag) return;
      setFeatureFlagCookie(exemptFlag, optOut);
      setToggleStates(prev => ({ ...prev, betaTestsExempt: optOut }));
    },
  };

  const hasOverrides =
    featureFlags.some(flag => toggleStates[flag.id] !== flag.defaultValue) ||
    Object.keys(phasedFlagStates).length > 0 ||
    Object.keys(modeStates).length > 0;

  return (
    <ToggleStarProvider
      value={{
        starredIds,
        onToggleStar: handleToggleStar,
        showStars: toggleWidgetEnabled,
      }}
    >
      <Head>
        <title>Toggles dashboard</title>
      </Head>
      <Header activePath="/toggles" />
      <main id="main-content">
        <PageContainer>
          <PageHeader>
            <PageTitle>Toggles</PageTitle>
            <PageDescription>
              Manage and test feature flags, phased flags and modes; changes
              only affect your own browser. Feature flags also have a public
              status which is set for 100% of users, which is done through devs
              running a script.
            </PageDescription>
          </PageHeader>

          <label
            htmlFor="toggles-search"
            style={{
              display: 'block',
              marginBottom: tokens.spacing.xs,
              fontWeight: 600,
            }}
          >
            Search toggles
          </label>
          <SearchInput
            id="toggles-search"
            type="search"
            placeholder="Search by name, description, or ID..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />

          <p
            style={{ color: tokens.colors.text.secondary }}
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {searchQuery && `Found ${pluralise(totalResults, 'result')}`}
          </p>

          <nav aria-label="Table of contents">
            <TableOfContentsList role="list">
              <li>
                <a href="#permanent">Permanent</a>
                <TableOfContentsSublist role="list">
                  <li>
                    <a href="#general">General</a>
                  </li>
                  <li>
                    <a href="#digital-team">Digital team</a>
                  </li>
                </TableOfContentsSublist>
              </li>
              <li>
                <a href="#wip">Work in progress</a>
                <TableOfContentsSublist role="list">
                  <li>
                    <a href="#feature-flags">Feature flags</a>
                  </li>
                  <li>
                    <a href="#phased-flags">Phased flags</a>
                  </li>
                  <li>
                    <a href="#staging">Staging</a>
                  </li>
                </TableOfContentsSublist>
              </li>
              <li>
                <a href="#modes">Modes</a>
              </li>
            </TableOfContentsList>
          </nav>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              // Holds the button's place so it appearing doesn't move the page
              minHeight: RESET_BUTTON_HEIGHT,
              marginBottom: tokens.spacing.md,
            }}
          >
            {hasOverrides && (
              <ResetButton
                onClick={resetEverything}
                aria-label="Reset everything to defaults"
              >
                <ResetIcon />
                Reset everything to defaults
              </ResetButton>
            )}
          </div>
        </PageContainer>

        {(hasPermanent || !searchQuery) && (
          <Section
            $background={tokens.colors.background.tinted}
            aria-labelledby="permanent"
          >
            <SectionInner>
              <SectionHeading id="permanent">
                <a href="#permanent">Permanent</a>
              </SectionHeading>
              <p style={{ marginTop: 0, color: tokens.colors.text.secondary }}>
                Long-lived flags that control established features.
              </p>

              {(generalFeatureFlags.length > 0 || !searchQuery) && (
                <ListOfToggles
                  betaTests={betaTests}
                  betaContext={betaContext}
                  title="General"
                  onReset={() => resetFlagGroup(generalFeatureFlags, 'General')}
                  anchorId="general"
                  description="Useful to all users."
                  featureFlags={generalFeatureFlags}
                  toggleStates={toggleStates}
                  setToggleStates={setToggleStates}
                  isSearching={searchQuery !== ''}
                />
              )}

              {(permanentFeatureFlags.length > 0 || !searchQuery) && (
                <ListOfToggles
                  betaTests={betaTests}
                  betaContext={betaContext}
                  title="Digital team"
                  onReset={() =>
                    resetFlagGroup(permanentFeatureFlags, 'Digital team')
                  }
                  anchorId="digital-team"
                  description="For the Digital team's own work."
                  featureFlags={permanentFeatureFlags}
                  subgroups={{
                    groups: digitalTeamSubgroups,
                    isOpen: subgroupState.isOpen,
                    onToggle: subgroupState.toggle,
                  }}
                  toggleStates={toggleStates}
                  setToggleStates={setToggleStates}
                  isSearching={searchQuery !== ''}
                />
              )}
            </SectionInner>
          </Section>
        )}

        {(hasWorkInProgress || !searchQuery) && (
          <Section
            $background={tokens.colors.background.section}
            aria-labelledby="wip"
          >
            <SectionInner>
              <SectionHeading id="wip">
                <a href="#wip">Work in progress</a>
              </SectionHeading>
              <p style={{ marginTop: 0, color: tokens.colors.text.secondary }}>
                Everything still being built or tested, before it becomes
                permanent.
              </p>

              {(experimentalFeatureFlags.length > 0 || !searchQuery) && (
                <ListOfToggles
                  betaTests={betaTests}
                  betaContext={betaContext}
                  title="Feature flags"
                  onReset={() =>
                    resetFlagGroup(experimentalFeatureFlags, 'Feature')
                  }
                  anchorId="feature-flags"
                  description="Experimental flags for features currently in development."
                  featureFlags={experimentalFeatureFlags}
                  toggleStates={toggleStates}
                  setToggleStates={setToggleStates}
                  isSearching={searchQuery !== ''}
                />
              )}

              {(filteredPhasedFlags.length > 0 || !searchQuery) && (
                <PhasedFlags
                  betaTests={betaTests}
                  betaContext={betaContext}
                  // Opting out or no consent only stops an assignment: the
                  // request function keeps previews working, and a kiosk is
                  // left out of both
                  betaAssignments={
                    isOptedOut || isKiosk || consent === false
                      ? {}
                      : betaAssignments
                  }
                  betaPreviews={isKiosk ? {} : betaPreviews}
                  phasedFlags={filteredPhasedFlags}
                  phasedFlagStates={phasedFlagStates}
                  setPhasedFlagStates={setPhasedFlagStates}
                  onReset={resetPhasedFlags}
                />
              )}

              {(stageFeatureFlags.length > 0 || !searchQuery) && (
                <ListOfToggles
                  betaTests={betaTests}
                  betaContext={betaContext}
                  title="Staging"
                  onReset={() => resetFlagGroup(stageFeatureFlags, 'Staging')}
                  anchorId="staging"
                  description="These flags are only active on the staging environment (www-stage)."
                  emptyMessage="No staging-only flags right now."
                  featureFlags={stageFeatureFlags}
                  toggleStates={toggleStates}
                  setToggleStates={setToggleStates}
                  isSearching={searchQuery !== ''}
                />
              )}
            </SectionInner>
          </Section>
        )}

        {(filteredModes.length > 0 || !searchQuery) && (
          <Section
            $background={tokens.colors.background.tinted}
            aria-labelledby="modes"
          >
            <SectionInner>
              <Modes
                modes={filteredModes}
                modeStates={modeStates}
                setModeStates={setModeStates}
                onReset={resetModes}
              />
            </SectionInner>
          </Section>
        )}

        <PageContainer>
          <p style={{ color: tokens.colors.text.secondary }}>
            Reset everything leaves the cookies of toggles that have been
            removed. This clears every <code>toggle_</code> cookie in this
            browser, including those and any beta test preview.
          </p>
          <ResetButton onClick={removeAllToggles}>
            <ResetIcon />
            Remove all existing and former toggles
          </ResetButton>
        </PageContainer>
      </main>

      <MessageRegion role="status" aria-live="polite">
        {message && (
          <MessageBox
            key={messageKey}
            $isError={message.isError}
            $isEnabled={message.isEnabled}
          >
            <span>{message.text}</span>
            <MessageClose
              onClick={() => setMessage(null)}
              aria-label="Dismiss message"
            >
              <span aria-hidden="true">×</span>
            </MessageClose>
            {!message.isError && (
              <MessageTimer
                $durationMs={MESSAGE_TIMEOUT_MS}
                aria-hidden="true"
              />
            )}
          </MessageBox>
        )}
      </MessageRegion>
    </ToggleStarProvider>
  );
};

export default TogglesPage;
