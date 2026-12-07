import { NextPage } from 'next';

import {
  ARCHIVES_GUIDE_UID,
  prismicPageIds,
} from '@weco/common/data/hardcoded-ids';
import { getServerData } from '@weco/common/server-data';
import { appError } from '@weco/common/services/app';
import { serialiseProps } from '@weco/common/utils/json';
import { isNotUndefined } from '@weco/common/utils/type-guards';
import {
  ServerSideProps,
  ServerSidePropsOrAppError,
} from '@weco/common/views/pages/_app';
import { getArchiveCategories } from '@weco/content/server-data/archiveCategories';
import {
  createClient,
  GetServerSidePropsPrismicClient,
} from '@weco/content/services/prismic/fetch';
import { fetchGuide } from '@weco/content/services/prismic/fetch/guides';
import { fetchPage } from '@weco/content/services/prismic/fetch/pages';
import { transformGuide } from '@weco/content/services/prismic/transformers/guides';
import { transformPage } from '@weco/content/services/prismic/transformers/pages';
import { apiErrorMessage } from '@weco/content/services/wellcome/api-error-message';
import { looksLikeCanonicalId } from '@weco/content/services/wellcome/catalogue';
import {
  getArchiveCollectionAccessCounts,
  getRelatedArchives,
  getWork,
} from '@weco/content/services/wellcome/catalogue/works';
import { setCacheControl } from '@weco/content/utils/setCacheControl';
import { isArchiveCollectionRoot } from '@weco/content/utils/works';
import WorkPage, {
  Props as WorkPageProps,
} from '@weco/content/views/pages/works/work';
import { phaseIsAtLeast } from '@weco/toggles';

const Page: NextPage<WorkPageProps> = props => {
  return <WorkPage {...props} />;
};

type Props = ServerSideProps<WorkPageProps>;

/**
 * Fetches the guide and page shown under "Using our archives" on archive
 * collection pages. Either one can be missing, or fail to fetch, without
 * breaking the works page: it's just left out.
 */
const fetchArchiveGuidance = async (
  client: GetServerSidePropsPrismicClient
): Promise<NonNullable<WorkPageProps['guidanceItems']>> => {
  const [guideDocument, pageDocument] = await Promise.all([
    fetchGuide(client, ARCHIVES_GUIDE_UID).catch(() => {
      console.warn('Failed to fetch archives guidance guide from Prismic');
      return undefined;
    }),
    fetchPage(client, prismicPageIds.register).catch(() => {
      console.warn('Failed to fetch library membership page from Prismic');
      return undefined;
    }),
  ]);

  // The body is dropped: only the promo is shown, and the guide's body is a
  // full article
  return [
    guideDocument && transformGuide(guideDocument),
    pageDocument && transformPage(pageDocument),
  ]
    .filter(isNotUndefined)
    .map(item => ({ ...item, untransformedBody: [] }));
};

export const getServerSideProps: ServerSidePropsOrAppError<
  Props
> = async context => {
  setCacheControl(context.res);
  const serverData = await getServerData(context);
  const { workId } = context.query;

  if (!looksLikeCanonicalId(workId)) {
    return { notFound: true };
  }

  const workResponse = await getWork({
    id: workId,
    shouldUseStagingApi: serverData.toggles.featureFlags.stagingApi,
    pipelineCluster: serverData.toggles.modes.cataloguePipeline,
  });

  if (workResponse.type === 'Redirect') {
    return {
      redirect: {
        destination: `/works/${workResponse.redirectToId}`,
        permanent: workResponse.status === 301,
      },
    };
  }

  if (workResponse.type === 'Error') {
    if (workResponse.httpStatus === 404) {
      return { notFound: true };
    }
    return appError(
      context,
      workResponse.httpStatus,
      apiErrorMessage(workResponse, 'Catalogue API error')
    );
  }

  const { url, ...work } = workResponse;

  // Only link to a category page that exists: the browse data leaves some
  // categories out (e.g. PSY and TP, see HIDDEN_ARCHIVE_CATEGORY_IDS) and
  // their pages 404, so a category missing from the list stays as plain text
  const archiveCategoryId = work.archive?.category.id;
  const showArchiveBrowsing = phaseIsAtLeast(
    serverData.toggles.phasedFlags.archiveBrowsingPhases,
    'mvp'
  );
  const isCollectionRoot = isArchiveCollectionRoot(work);

  const [
    archiveCategorySlug,
    archiveAccessCounts,
    guidanceItems,
    relatedArchives,
  ] = await Promise.all([
    archiveCategoryId && showArchiveBrowsing
      ? getArchiveCategories().then(
          categories =>
            categories.find(category => category.id === archiveCategoryId)?.slug
        )
      : undefined,
    isCollectionRoot
      ? getArchiveCollectionAccessCounts(
          work.id,
          serverData.toggles.featureFlags.stagingApi,
          serverData.toggles.modes.cataloguePipeline
        )
      : undefined,
    isCollectionRoot ? fetchArchiveGuidance(createClient(context)) : undefined,
    isCollectionRoot
      ? getRelatedArchives({
          work,
          shouldUseStagingApi: serverData.toggles.featureFlags.stagingApi,
          pipelineCluster: serverData.toggles.modes.cataloguePipeline,
        })
      : [],
  ]);

  return {
    props: serialiseProps<Props>({
      work,
      archiveCategorySlug,
      archiveAccessCounts,
      guidanceItems,
      relatedArchives,
      apiUrl: url,
      serverData,
    }),
  };
};

export default Page;
