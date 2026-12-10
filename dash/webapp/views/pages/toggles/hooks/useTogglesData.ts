import { getCookie, getCookies } from 'cookies-next';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  analyticsConsent,
  ModeDefinition,
  parseBetaAssignments,
  personalFeatureFlagValue,
  personalPhaseValue,
  PublishedBetaTest,
  PublishedPhasedFlag,
} from '@weco/toggles';

import {
  FeatureFlag,
  MAX_STARRED_TOGGLES,
  parseStarredToggles,
  setStarredToggles,
  STARRED_TOGGLES_COOKIE,
  ToggleStates,
} from '../toggles.helpers';
import { ToggleMessage } from './useFloatingMessage';

/**
 * Loads the published toggles, and this browser's current state for each of
 * them from its cookies.
 */
export const useTogglesData = (
  setMessage: (message: ToggleMessage) => void
) => {
  const [toggleStates, setToggleStates] = useState<ToggleStates>({});
  const [featureFlags, setFeatureFlags] = useState<FeatureFlag[]>([]);
  const [phasedFlags, setPhasedFlags] = useState<PublishedPhasedFlag[]>([]);
  const [phasedFlagStates, setPhasedFlagStates] = useState<
    Record<string, string>
  >({});
  const [betaTests, setBetaTests] = useState<PublishedBetaTest[]>([]);
  const [betaAssignments, setBetaAssignments] = useState<
    ReturnType<typeof parseBetaAssignments>
  >({});
  const [consent, setConsent] = useState<boolean | undefined>(undefined);

  // There's one message box, so a second failure has to add to the first
  // failure's text rather than replace it
  const failedLoads = useRef<string[]>([]);
  const reportFailedLoad = useCallback(
    (what: string) => {
      failedLoads.current.push(what);
      setMessage({
        text: `Failed to load ${failedLoads.current.join(' and ')}. Please try refreshing.`,
        isError: true,
      });
    },
    [setMessage]
  );

  // A test's own cookie: `true` previews its variant, `false` its control.
  // Read on every render, so removing all toggles clears a preview at once.
  const betaPreviews: Record<string, string> = Object.fromEntries(
    betaTests.flatMap(test => {
      const value = getCookie(`toggle_${test.id}`);
      return value === 'true' || value === 'false' ? [[test.id, value]] : [];
    })
  );
  const [modes, setModes] = useState<ModeDefinition[]>([]);
  const [modeStates, setModeStates] = useState<Record<string, string>>({});
  const [starredIds, setStarredIds] = useState<string[]>([]);

  useEffect(() => {
    // The files send no Cache-Control, so without this the browser can keep
    // showing a test's state from before the last command
    fetch('https://toggles.wellcomecollection.org/toggles.json', {
      cache: 'no-store',
    })
      .then(resp => resp.json())
      .then(json => {
        const flags: FeatureFlag[] = json.featureFlags ?? [];
        const phasedFlagDefinitions: PublishedPhasedFlag[] =
          json.phasedFlags ?? [];
        const modeDefinitions: ModeDefinition[] = json.modes ?? [];

        setFeatureFlags(flags);
        setPhasedFlags(phasedFlagDefinitions);
        setModes(modeDefinitions);

        const cookies = getCookies();
        const initialStates: ToggleStates = {};
        setBetaAssignments(parseBetaAssignments(cookies.beta_tests));
        setConsent(analyticsConsent(cookies.CookieControl));

        // Feature flags: cookie value or default
        for (const toggle of flags) {
          // Same rule as the site
          initialStates[toggle.id] =
            personalFeatureFlagValue(toggle, cookies[`toggle_${toggle.id}`]) ??
            toggle.defaultValue;
        }

        // Phased flags: only record a state when the cookie is a phase that
        // still exists, or `off` once a phase is public - same reasoning as
        // modes below, but validated against each flag's own phases list
        // rather than one shared list.
        const initialPhasedFlagStates: Record<string, string> = {};
        for (const flag of phasedFlagDefinitions) {
          const cookieKey = `toggle_${flag.id}`;
          const cookieValue = cookies[cookieKey];
          if (
            cookieValue &&
            personalPhaseValue(flag, cookieValue) !== undefined
          ) {
            initialPhasedFlagStates[flag.id] = cookieValue;
          }
        }
        setPhasedFlagStates(initialPhasedFlagStates);

        // Modes: read plain string cookie values
        const initialModeStates: Record<string, string> = {};
        for (const mode of modeDefinitions) {
          const cookieKey = `toggle_${mode.id}`;
          const cookieValue = cookies[cookieKey];
          if (cookieValue && cookieValue.length > 0) {
            initialModeStates[mode.id] = cookieValue;
          }
        }
        setModeStates(initialModeStates);

        // Prune any starred id that no longer matches a real toggle (e.g.
        // one that's since been deleted) - otherwise it lingers in the
        // cookie forever, still counting toward the 6-item cap, with no
        // star button left anywhere to un-star it from.
        const validIds = new Set([
          ...flags.map(f => f.id),
          ...phasedFlagDefinitions.map(f => f.id),
          ...modeDefinitions.map(m => m.id),
        ]);

        // getCookie rather than cookies[...] - client-side getCookies()
        // returns raw values, but setCookie URL-encodes the commas, so a
        // multi-star list would come back as one unrecognised id and get
        // pruned to nothing.
        const parsedStarredIds = parseStarredToggles(
          getCookie(STARRED_TOGGLES_COOKIE)
        );
        const prunedStarredIds = parsedStarredIds.filter(id =>
          validIds.has(id)
        );
        if (prunedStarredIds.length !== parsedStarredIds.length) {
          setStarredToggles(prunedStarredIds);
        }
        setStarredIds(prunedStarredIds);

        setToggleStates(initialStates);
      })
      .catch(() => reportFailedLoad('toggles'));
  }, [reportFailedLoad]);

  useEffect(() => {
    // The rest of the page works without it, but say so rather than show no betas
    fetch('https://toggles.wellcomecollection.org/tests.json', {
      cache: 'no-store',
    })
      .then(resp => {
        if (!resp.ok) throw new Error(`tests.json returned ${resp.status}`);
        return resp.json();
      })
      .then(json => setBetaTests(json.tests ?? []))
      .catch(() => reportFailedLoad('beta tests'));
  }, [reportFailedLoad]);

  const handleToggleStar = useCallback((id: string) => {
    setStarredIds(prev => {
      const isRemoving = prev.includes(id);
      if (!isRemoving && prev.length >= MAX_STARRED_TOGGLES) return prev;

      const next = isRemoving
        ? prev.filter(starredId => starredId !== id)
        : [...prev, id];
      setStarredToggles(next);
      return next;
    });
  }, []);

  return {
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
  };
};
