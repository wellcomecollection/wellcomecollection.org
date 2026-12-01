import { useRouter } from 'next/router';
import { useEffect } from 'react';

import { BETA_TESTS_VALUE_FUNCTION } from '@weco/common/services/app/analytics-scripts/beta-tests-datalayer';

type WindowWithBetaTests = Window & {
  dataLayer?: unknown[];
  [BETA_TESTS_VALUE_FUNCTION]?: (pathname: string) => string;
};

/**
 * Sets the `toggles` dataLayer value again on each client-side navigation, as
 * the inline script only runs on a full page load and a test only covers some
 * pages. An empty string clears it on a page no test covers. It runs before
 * the history changes, so GTM's history change trigger sees the new value.
 */
const useBetaTestsDataLayer = (): void => {
  const router = useRouter();
  useEffect(() => {
    const handleBeforeHistoryChange = (url: string) => {
      const win = window as WindowWithBetaTests;
      const valueFor = win[BETA_TESTS_VALUE_FUNCTION];
      if (!valueFor || !win.dataLayer) return;
      const { pathname } = new URL(url, window.location.origin);
      win.dataLayer.push({ toggles: valueFor(pathname) });
    };

    router.events.on('beforeHistoryChange', handleBeforeHistoryChange);
    return () => {
      router.events.off('beforeHistoryChange', handleBeforeHistoryChange);
    };
  }, []);
};

export default useBetaTestsDataLayer;
