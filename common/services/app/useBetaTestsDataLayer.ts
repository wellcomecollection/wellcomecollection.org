import { useRouter } from 'next/router';
import { useEffect, useRef } from 'react';

import {
  BETA_TESTS_VALUE_FUNCTION,
  WindowWithBetaTests,
} from '@weco/common/services/app/analytics-scripts/beta-tests-datalayer';
import { BetaTestPaths } from '@weco/toggles';

// The `toggles` value the inline script pushed on load, if it pushed one
const loadedValue = (dataLayer: unknown[]): string | undefined => {
  const last = [...dataLayer]
    .reverse()
    .find(
      (entry): entry is { toggles: unknown } =>
        typeof entry === 'object' && entry !== null && 'toggles' in entry
    );
  return typeof last?.toggles === 'string' ? last.toggles : undefined;
};

// The inline script only runs on a full page load, so this sets the value on
// client-side navigation
const useBetaTestsDataLayer = (betaTestPaths?: BetaTestPaths): void => {
  const router = useRouter();
  const latestPaths = useRef(betaTestPaths);
  latestPaths.current = betaTestPaths;

  useEffect(() => {
    const win = window as WindowWithBetaTests;
    let published = win.dataLayer ? loadedValue(win.dataLayer) : undefined;

    const publish = (url: string) => {
      const valueFor = win[BETA_TESTS_VALUE_FUNCTION];
      if (!valueFor || !win.dataLayer) return;
      const { pathname } = new URL(url, window.location.origin);

      // undefined clears the value on a page no test covers
      const value = valueFor(pathname, latestPaths.current) || undefined;
      if (value !== published) {
        win.dataLayer.push({ toggles: value });
        published = value;
      }
    };

    // Two listeners. beforeHistoryChange runs before the URL changes, so GTM's
    // history change trigger already has the new page's value. routeChangeComplete
    // runs again once the new page's own test paths have arrived.
    router.events.on('beforeHistoryChange', publish);
    router.events.on('routeChangeComplete', publish);
    return () => {
      router.events.off('beforeHistoryChange', publish);
      router.events.off('routeChangeComplete', publish);
    };
  }, []);
};

export default useBetaTestsDataLayer;
