import { getCookies } from 'cookies-next';
import {
  createContext,
  FunctionComponent,
  PropsWithChildren,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useTheme } from 'styled-components';

import { isValidKioskMode } from '@weco/common/contexts/KioskContext/is-valid-kiosk-mode';
import useIsomorphicLayoutEffect from '@weco/common/hooks/useIsomorphicLayoutEffect';
import {
  ACTIVE_COOKIE_BANNER_ID,
  COOKIE_BANNER_PARENT_ID,
} from '@weco/common/services/app/civic-uk';
import { Size } from '@weco/common/views/themes/config';

export type AppContextProps = {
  isEnhanced: boolean;
  isFullSupportBrowser: boolean;
  windowSize: Size;
  activeAudioPlayerId: string | null;
  setActiveAudioPlayerId: (id: string) => void;
  audioPlaybackRate: number;
  setAudioPlaybackRate: (rate: number) => void;
  hasAcknowledgedCookieBanner: boolean;
  setHasAcknowledgedCookieBanner: (isAcknowledged: boolean) => void;
  isMobileOrTabletDevice: boolean;
};

export const appContextDefaults: AppContextProps = {
  isEnhanced: false,
  isFullSupportBrowser: false,
  windowSize: 'small' as Size,
  activeAudioPlayerId: null,
  setActiveAudioPlayerId: () => null,
  audioPlaybackRate: 1,
  setAudioPlaybackRate: () => null,
  hasAcknowledgedCookieBanner: false,
  setHasAcknowledgedCookieBanner: () => null,
  isMobileOrTabletDevice: true,
};

const AppContext = createContext<AppContextProps>(appContextDefaults);

export function useAppContext(): AppContextProps {
  const contextState = useContext(AppContext);
  return contextState;
}

// Ideally we'd use feature detection to determine if the browser supports
// displaying pdfs inline (navigator.pdfViewerEnabled).
// However, iOS passes this test but does not provide a good user experience
// We therefore use a user-agent based detection for mobile and tablet devices.
function checkForMobileOrTabletDevice(): boolean {
  return (
    /Mobi|Android|iPad|iPhone|iPod|tablet|Tablet|Silk|Kindle|BlackBerry|PlayBook|KFAPWI|(Android.+Mobile)/i.test(
      navigator.userAgent
    ) ||
    // Alternative approach to detect iPad with iOS 13+ that disguises as desktop
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export const AppContextProvider: FunctionComponent<PropsWithChildren> = ({
  children,
}) => {
  const theme = useTheme();

  function getWindowSize(): Size {
    // Get the root font size to calculate viewport width in rem
    const rootFontSize = parseFloat(
      getComputedStyle(document.documentElement).fontSize
    );
    const viewportWidthInRem = window.innerWidth / rootFontSize;

    // Extract numeric value from rem strings
    const sm = parseFloat(theme.sizes.sm);
    const md = parseFloat(theme.sizes.md);
    const lg = parseFloat(theme.sizes.lg);

    if (viewportWidthInRem < sm) {
      return 'zero';
    }
    if (viewportWidthInRem < md) {
      return 'sm';
    }
    if (viewportWidthInRem < lg) {
      return 'md';
    }
    return 'lg';
  }
  const [isEnhanced, setIsEnhanced] = useState(appContextDefaults.isEnhanced);
  const [isFullSupportBrowser, setIsFullSupportBrowser] = useState(
    appContextDefaults.isFullSupportBrowser
  );
  const [windowSize, setWindowSize] = useState<Size>(
    appContextDefaults.windowSize
  );
  const [activeAudioPlayerId, setActiveAudioPlayerId] = useState<string | null>(
    null
  );
  const [audioPlaybackRate, setAudioPlaybackRate] = useState(
    appContextDefaults.audioPlaybackRate
  );
  const [hasAcknowledgedCookieBanner, setHasAcknowledgedCookieBanner] =
    useState(() => {
      const cookies = getCookies();

      // Cookie banner is considered acknowledged if:
      // 1. The CookieControl cookie exists, OR
      // 2. We're in kiosk mode (consent is always granted)
      return (
        Boolean(cookies.CookieControl) ||
        isValidKioskMode(cookies.toggle_kioskMode)
      );
    });
  const [isMobileOrTabletDevice, setisMobileOrTabletDevice] = useState(
    appContextDefaults.isMobileOrTabletDevice
  );

  useEffect(() => {
    setIsEnhanced(true);
    setisMobileOrTabletDevice(checkForMobileOrTabletDevice());
  }, []);

  // We need the initial state to be set before rendering to avoid
  // flashing of content, so use `useLayoutEffect` for the initial
  // setting of `windowSize`
  function updateWindowSize() {
    setWindowSize(getWindowSize());
  }

  useEffect(() => {
    window.addEventListener('resize', updateWindowSize);
    return () => window.removeEventListener('resize', updateWindowSize);
  }, []);

  useIsomorphicLayoutEffect(() => {
    updateWindowSize();
  }, []);

  useEffect(() => {
    // The presence of IntersectionObserver is a useful proxy for browsers that we
    // want to support in full: https://caniuse.com/intersectionobserver
    setIsFullSupportBrowser('IntersectionObserver' in window);
  }, []);

  useEffect(() => {
    // If CookieControl has not been set yet;
    if (!hasAcknowledgedCookieBanner) {
      // If banner or popup is actively displaying
      if (document.getElementById(ACTIVE_COOKIE_BANNER_ID)) {
        // Only once has the overlay gone from the DOM can we consider the cookie banner acknowledged
        // The parent element is always in the DOM, but if it has no children then it's inactive.
        const callback: MutationCallback = mutationList => {
          for (const mutation of mutationList) {
            if (mutation.type === 'childList') {
              setHasAcknowledgedCookieBanner(
                document.getElementById(COOKIE_BANNER_PARENT_ID)
                  ?.childElementCount === 0
              );
            }
          }
        };
        const observer = new MutationObserver(callback);
        observer.observe(document.body, { childList: true, subtree: true });
        return () => observer.disconnect();
      } else if (!document.getElementById(COOKIE_BANNER_PARENT_ID)) {
        // If the CivicUK script failed to load for any reason, we should consider it acknowledged by default.
        // We need this for our tests and Cardigan as well.
        setHasAcknowledgedCookieBanner(true);
      }
    }
  }, [hasAcknowledgedCookieBanner]);

  return (
    <AppContext.Provider
      value={{
        isEnhanced,
        isFullSupportBrowser,
        windowSize,
        activeAudioPlayerId,
        setActiveAudioPlayerId,
        audioPlaybackRate,
        setAudioPlaybackRate,
        hasAcknowledgedCookieBanner,
        setHasAcknowledgedCookieBanner,
        isMobileOrTabletDevice,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export default AppContext;
