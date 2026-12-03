import { GuidesDocument as RawGuidesDocument } from '@weco/common/prismicio-types';
import {
  commonPrismicFieldsFetchLinks,
  guideFetchLinks,
  guideFormatsFetchLinks,
  teamsFetchLinks,
} from '@weco/content/services/prismic/types';

import { fetcher, GetServerSidePropsPrismicClient } from '.';

const fetchLinks = [
  ...commonPrismicFieldsFetchLinks,
  ...guideFormatsFetchLinks,
  ...guideFetchLinks,
  ...teamsFetchLinks,
];

const guidesFetcher = fetcher<RawGuidesDocument>('guides', fetchLinks);

export const fetchGuide = async (
  client: GetServerSidePropsPrismicClient,
  id: string
): Promise<RawGuidesDocument | undefined> => {
  const guideDocument =
    (await guidesFetcher.getByUid(client, id)) ||
    (await guidesFetcher.getById(client, id));

  return guideDocument;
};
