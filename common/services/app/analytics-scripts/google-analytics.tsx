import { FunctionComponent } from 'react';

import { ConsentStatusProps } from '@weco/common/server-data/types';
import { Modes, Toggles } from '@weco/toggles';

import { betaTestsDataLayerScript } from './beta-tests-datalayer';

// Don't use the next/script `Script` component for these as in
// Next.js v11 it does not work when inside a `Head` component
type Props = {
  data: {
    toggles?: Toggles;
  };
  consentStatus: ConsentStatusProps;
};

function getKioskDevice(modes?: Modes): string | null {
  if (!modes) return null;
  return modes.kioskMode ?? null;
}

export const Ga4DataLayer: FunctionComponent<Props> = ({
  data,
  consentStatus,
}) => {
  const kioskDevice = getKioskDevice(data.toggles?.modes);

  return (
    <script
      id="google-analytics-data-layer"
      dangerouslySetInnerHTML={{
        __html: `
            window.dataLayer = window.dataLayer || [];

            function gtag(){window.dataLayer.push(arguments);}
              
            gtag('consent', 'default', {
              'analytics_storage': ${
                consentStatus.analytics ? '"granted"' : '"denied"'
              },
              'ad_storage': ${
                consentStatus.marketing ? '"granted"' : '"denied"'
              },
              'ad_user_data':  ${
                consentStatus.marketing ? '"granted"' : '"denied"'
              },
              'ad_personalization':  ${
                consentStatus.marketing ? '"granted"' : '"denied"'
              },
            });

            ${betaTestsDataLayerScript(data.toggles?.betaTestPaths ?? [])}

            ${
              kioskDevice
                ? `window.dataLayer.push({
                device: ${JSON.stringify(kioskDevice)}
              });`
                : ''
            }
          `,
      }}
    />
  );
};

export const GoogleTagManager: FunctionComponent = () => (
  <script
    id="google-tag-manager"
    dangerouslySetInnerHTML={{
      __html: `
          (function(w,d,s,l,i){w[l] = w[l] || [];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-53DFWQD');`,
    }}
  />
);
