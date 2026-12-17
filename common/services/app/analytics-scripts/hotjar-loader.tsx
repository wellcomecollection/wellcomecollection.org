import Router from 'next/router';
import { FunctionComponent, useEffect, useRef, useState } from 'react';

import {
  CookieConsentEvent,
  getConsentState,
} from '@weco/common/services/app/civic-uk';
import { BetaTestPaths } from '@weco/toggles';

import { hotjarSurveyEvent } from './hotjar-survey-event';

const HOTJAR_ID = 3858;
const HOTJAR_SV = 6;

type WindowWithHotjar = Window & {
  hj?: (...args: unknown[]) => void;
};

type Props = {
  betaTestPaths?: BetaTestPaths;
};

export const HotjarLoader: FunctionComponent<Props> = ({ betaTestPaths }) => {
  const [hasConsent, setHasConsent] = useState<boolean>(false);
  const [scriptLoaded, setScriptLoaded] = useState<boolean>(false);
  const latestBetaTestPaths = useRef(betaTestPaths);
  latestBetaTestPaths.current = betaTestPaths;

  useEffect(() => {
    // Check initial consent state from cookie
    const initialConsent = getConsentState('analytics');
    setHasConsent(initialConsent);

    // Listen for consent changes
    const handleConsentChange = (event: CookieConsentEvent) => {
      if (event.detail.analyticsConsent === 'granted') {
        setHasConsent(true);
      } else if (event.detail.analyticsConsent === 'denied') {
        setHasConsent(false);
      }
    };

    window.addEventListener(
      'consentChanged',
      handleConsentChange as EventListener
    );

    return () => {
      window.removeEventListener(
        'consentChanged',
        handleConsentChange as EventListener
      );
    };
  }, []);

  useEffect(() => {
    // Only load script if we have consent and haven't loaded it yet
    if (hasConsent && !scriptLoaded) {
      if ('hj' in window) {
        setScriptLoaded(true);
        return;
      }

      // Load Hotjar dynamically
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (function (h: any, o: Document, t: string, j: string) {
        h.hj =
          h.hj ||
          function (...args: unknown[]) {
            (h.hj.q = h.hj.q || []).push(args);
          };
        h._hjSettings = { hjid: HOTJAR_ID, hjsv: HOTJAR_SV };
        const a = o.getElementsByTagName('head')[0];
        const r = o.createElement('script');
        r.async = true;
        r.src = t + h._hjSettings.hjid + j + h._hjSettings.hjsv;
        r.onload = () => setScriptLoaded(true);
        a.appendChild(r);
      })(window, document, 'https://static.hotjar.com/c/hotjar-', '.js?sv=');
    }
  }, [hasConsent, scriptLoaded]);

  // routeChangeComplete runs once the new page's test paths have arrived.
  // Router rather than useRouter(), whose object is a copy from one render and
  // would keep the first page's route in this listener.
  // Consent can be revoked and granted again after the script has loaded, so it
  // re-runs on hasConsent to send the current page's event again.
  useEffect(() => {
    if (!scriptLoaded || !hasConsent) return;

    const sendSurveyEvent = (url: string) => {
      // hasConsent only hears about changes made in this tab
      if (!getConsentState('analytics')) return;

      // No serverData: an error page, where no survey shows
      if (!latestBetaTestPaths.current) return;

      const { pathname } = new URL(url, window.location.origin);
      const surveyEvent = hotjarSurveyEvent({
        pathname,
        route: Router.pathname,
        betaTestPaths: latestBetaTestPaths.current,
      });
      if (surveyEvent) (window as WindowWithHotjar).hj?.('event', surveyEvent);
    };

    sendSurveyEvent(window.location.href);
    Router.events.on('routeChangeComplete', sendSurveyEvent);
    return () => Router.events.off('routeChangeComplete', sendSurveyEvent);
  }, [scriptLoaded, hasConsent]);

  // This component doesn't render anything
  return null;
};
