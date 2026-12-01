import { useRouter } from 'next/router';
import { useEffect, useRef } from 'react';

import { BETA_TESTS_VALUE_FUNCTION } from '@weco/common/services/app/analytics-scripts/beta-tests-datalayer';
import { BetaTestPaths } from '@weco/toggles';

type WindowWithBetaTests = Window & {
  dataLayer?: unknown[];
  [BETA_TESTS_VALUE_FUNCTION]?: (
    pathname: string,
    latestTests?: BetaTestPaths
  ) => string;
};

// The `toggles` value the inline script pushed on load, '' if it pushed none
const loadedValue = (dataLayer: unknown[]): unknown => {
  const last = [...dataLayer]
    .reverse()
    .find(
      (entry): entry is { toggles: unknown } =>
        typeof entry === 'object' && entry !== null && 'toggles' in entry
    );
  return last ? last.toggles : '';
};

// The inline script only runs on a full page load, so this sets the value on
// client-side navigation
const useBetaTestsDataLayer = (betaTestPaths?: BetaTestPaths): void => {
  const router = useRouter();
  const latestPaths = useRef(betaTestPaths);
  latestPaths.current = betaTestPaths;

  useEffect(() => {
    const win = window as WindowWithBetaTests;
    let published = win.dataLayer ? loadedValue(win.dataLayer) : '';

    const publish = (url: string) => {
      const valueFor = win[BETA_TESTS_VALUE_FUNCTION];
      if (!valueFor || !win.dataLayer) return;
      const { pathname } = new URL(url, window.location.origin);
      const value = valueFor(pathname, latestPaths.current);
      // '' clears the value on a page no test covers
      if (value !== published) {
        win.dataLayer.push({ toggles: value });
        published = value;
      }
    };

    // Before the history changes, so GTM's history change trigger sees the
    // new page's value, then again with the new page's own test paths
    router.events.on('beforeHistoryChange', publish);
    router.events.on('routeChangeComplete', publish);
    return () => {
      router.events.off('beforeHistoryChange', publish);
      router.events.off('routeChangeComplete', publish);
    };
  }, []);
};

export default useBetaTestsDataLayer;
