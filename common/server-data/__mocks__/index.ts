import { CollectionVenueDocument as RawCollectionVenueDocument } from '@weco/common/prismicio-types';
import { ServerData } from '@weco/common/server-data/types';
import {
  emptyGlobalAlert,
  emptyPopupDialog,
  emptyPrismicQuery,
} from '@weco/common/services/prismic/documents';
import { FeatureFlags, Modes, PhasedFlags, Tests } from '@weco/toggles';

export async function init(): Promise<void> {
  // we avoid writing to the filesystem so we can run this in CI
}

export function clear(): void {
  // We do nothing here as we haven't created any timeouts
}

export async function getServerData(): Promise<ServerData> {
  return {
    toggles: {
      featureFlags: {} as FeatureFlags,
      phasedFlags: {} as PhasedFlags,
      tests: {} as Tests,
      betaTestPaths: [],
      modes: {} as Modes,
    },
    prismic: {
      globalAlert: emptyGlobalAlert(),
      popupDialog: emptyPopupDialog(),
      collectionVenues: emptyPrismicQuery<RawCollectionVenueDocument>(),
      readingRoomStories: {},
      tendernessAndRageContent: {},
    },
    consentStatus: {
      analytics: false,
      marketing: false,
      cookieExists: false,
    },
  };
}
