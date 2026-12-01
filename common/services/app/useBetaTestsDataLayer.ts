import { useRouter } from 'next/router';
import { useEffect } from 'react';

import { BETA_TESTS_VALUE_FUNCTION } from '@weco/common/services/app/analytics-scripts/beta-tests-datalayer';

type WindowWithBetaTests = Window & {
  dataLayer?: unknown[];
  [BETA_TESTS_VALUE_FUNCTION]?: (pathname: string) => string;
};

// The inline script only runs on a full page load. Runs before the history
// changes, so GTM's history change trigger sees the new page's value.
// The `toggles` value GTM holds now, '' if it was never set
const currentValue = (dataLayer: unknown[]): unknown => {
  const last = [...dataLayer]
    .reverse()
    .find(
      (entry): entry is { toggles: unknown } =>
        typeof entry === 'object' && entry !== null && 'toggles' in entry
    );
  return last ? last.toggles : '';
};

const useBetaTestsDataLayer = (): void => {
  const router = useRouter();
  useEffect(() => {
    const handleBeforeHistoryChange = (url: string) => {
      const win = window as WindowWithBetaTests;
      const valueFor = win[BETA_TESTS_VALUE_FUNCTION];
      if (!valueFor || !win.dataLayer) return;
      const { pathname } = new URL(url, window.location.origin);
      const value = valueFor(pathname);
      // '' clears the value on a page no test covers
      if (value !== currentValue(win.dataLayer)) {
        win.dataLayer.push({ toggles: value });
      }
    };

    router.events.on('beforeHistoryChange', handleBeforeHistoryChange);
    return () => {
      router.events.off('beforeHistoryChange', handleBeforeHistoryChange);
    };
  }, []);
};

export default useBetaTestsDataLayer;
