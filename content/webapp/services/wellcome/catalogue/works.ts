import { propsToQuery } from '@weco/common/utils/routes';
import {
  globalApiOptions,
  logFetchFailure,
  QueryProps,
  readApiResponse,
  rootUris,
  wellcomeApiError,
  WellcomeApiError,
  wellcomeApiFetch,
} from '@weco/content/services/wellcome';
import { toIsoDateString } from '@weco/content/services/wellcome/catalogue/index';
import {
  emptyWorksProps,
  toQuery,
  WorksProps,
} from '@weco/content/utils/links/search/works';
import {
  getRelatedArchivesQueryIds,
  rankRelatedArchives,
} from '@weco/content/utils/related-archives';
import { isArchiveCollectionRoot } from '@weco/content/utils/works';

import { catalogueQuery, looksLikeCanonicalId, notFound } from '.';
import {
  CatalogueApiRedirect,
  CatalogueResultsList,
  CatalogueWorksApiProps,
  ItemsList,
  Work,
} from './types';

export type ArchiveWorkData = {
  title: string;
  productionDates: string[];
  primaryContributorLabel: string | undefined;
  physicalDescription: string | undefined;
};

type GetWorkProps = {
  id: string;
  shouldUseStagingApi?: boolean;
  pipelineCluster?: string | null;
  include?: string[];
};

// `identifiers` is here rather than in `workIncludes` because
// `isArchiveCollectionRoot` needs it to spot TEI manuscripts, and that runs on
// search results too.
const worksIncludes = [
  'production',
  'contributors',
  'partOf',
  'collection',
  'identifiers',
];

const workIncludes = [
  ...worksIncludes,
  'images',
  'items',
  'subjects',
  'genres',
  'notes',
  'formerFrequency',
  'designation',
  'parts',
  'languages',
  'holdings',
  'archive',
];

export const missingAltTextMessage =
  'No text description is available for this image';

const redirect = (id: string, status = 302): CatalogueApiRedirect => ({
  type: 'Redirect',
  redirectToId: id,
  status,
});

/** Run a query with the works API.
 *
 * Note: this method is responsible for encoding parameters in an API-compatible
 * way, e.g. wrapping strings in quotes.  Callers should pass in an unencoded
 * set of parameters.
 *
 * https://wellcomecollection.org/works?subjects.label=%22Thackrah%2C+Charles+Turner%2C+1795-1833%22
 */
export async function getWorks(
  props: QueryProps<CatalogueWorksApiProps> & {
    isMinimalIncludes?: boolean;
    extraIncludes?: string[];
  }
): Promise<CatalogueResultsList<Work> | WellcomeApiError> {
  const params: WorksProps = {
    ...emptyWorksProps,
    ...props.params,
  };
  const query = toQuery(params);

  const extendedParams = {
    ...params,
    ...query,
    'production.dates.from': toIsoDateString(
      query['production.dates.from'] as string,
      'from'
    ),
    'production.dates.to': toIsoDateString(
      query['production.dates.to'] as string,
      'to'
    ),
    include: [
      ...(props.isMinimalIncludes ? [] : worksIncludes),
      ...(props.extraIncludes ?? []),
    ],
  };

  return catalogueQuery('works', {
    ...props,
    params: extendedParams,
  });
}

type WorkResponse =
  (Work & { url: string }) | WellcomeApiError | CatalogueApiRedirect;

export async function getWork({
  id,
  shouldUseStagingApi,
  pipelineCluster,
  include = workIncludes,
}: GetWorkProps): Promise<WorkResponse> {
  if (typeof window !== 'undefined') {
    throw new Error(
      'getWork only runs on the server; use getWorkClientSide in the browser'
    );
  }

  if (!looksLikeCanonicalId(id)) {
    return notFound();
  }

  const apiOptions = globalApiOptions(shouldUseStagingApi);

  const params = {
    include,
    // propsToQuery drops undefined values, so no param is added when the
    // cataloguePipeline mode is unset
    elasticCluster: pipelineCluster,
  };

  const searchParams = new URLSearchParams(propsToQuery(params)).toString();
  const url = `${rootUris[apiOptions.env.catalogue]}/catalogue/v2/works/${id}?${searchParams}`;

  let res: Response;
  try {
    res = await wellcomeApiFetch(url, { redirect: 'manual' });
  } catch (error) {
    logFetchFailure(url, error);
    return wellcomeApiError();
  }

  // When records from Miro have been merged with Sierra data, we redirect the
  // latter to the former. This would happen quietly on the API request, but we
  // would then have duplicates emerging, which wouldn't be useful for search
  // engines so we respect the redirect inside the catalogue webapp.

  if (res.status === 301 || res.status === 302) {
    const location = res.headers.get('location');
    const id = location?.match(/works\/([^?].*)\?/)?.[1];
    return id ? redirect(id, res.status) : notFound();
  }

  if (res.status === 404) {
    return notFound();
  }

  const work = (await readApiResponse(url, res)) as Work | WellcomeApiError;
  return work.type === 'Error' ? work : { ...work, url };
}

export async function getWorkClientSide(workId: string): Promise<WorkResponse> {
  // passing credentials: 'same-origin' ensures we pass the cookies to
  // the API; in particular the toggle cookies
  const response = await fetch(`/api/works/${workId}`, {
    credentials: 'same-origin',
  });

  const resp = await response.json();

  if (resp.type === 'Redirect') {
    return getWorkClientSide(resp.redirectToId);
  } else {
    return resp;
  }
}

export async function getArchiveWorks(
  ids: string[],
  shouldUseStagingApi?: boolean,
  pipelineCluster?: string | null
): Promise<Record<string, ArchiveWorkData>> {
  const settled = await Promise.allSettled(
    ids.map(id =>
      getWork({
        id,
        shouldUseStagingApi,
        pipelineCluster,
        include: ['production', 'contributors'],
      })
    )
  );

  return Object.fromEntries(
    settled
      .flatMap((outcome, i) => {
        if (outcome.status === 'rejected') {
          console.warn(
            `Failed to fetch archive work ${ids[i]}:`,
            outcome.reason
          );
          return [];
        }
        const result = outcome.value;
        if (result.type === 'Error' || result.type === 'Redirect') return [];
        return [result];
      })
      .map(work => {
        const date = work.production?.[0]?.dates?.[0]?.label;
        const contributor = work.contributors.find(c => c.primary)?.agent.label;
        return [
          work.id,
          {
            title: work.title,
            productionDates: date ? [date] : [],
            primaryContributorLabel: contributor,
            physicalDescription: work.physicalDescription || undefined,
          } satisfies ArchiveWorkData,
        ];
      })
  );
}

// The shape ArchiveCard (content/webapp/views/components/ArchiveCard) needs -
// computed here, server-side, from the full catalogue Work so the page
// component doesn't have to know about contributors/production/etc.
export type ArchiveCategoryWorkCard = {
  id: string;
  title: string;
  label?: string;
  description?: string;
  contributor?: string;
  date?: string;
  extent?: string;
};

function toArchiveCategoryWorkCard(work: Work): ArchiveCategoryWorkCard {
  const primaryContributor = work.contributors.find(
    contributor => contributor.primary
  );

  return {
    id: work.id,
    title: work.title,
    label: work.referenceNumber,
    description: work.shortDescription,
    contributor: primaryContributor?.agent.label,
    date: work.production?.[0]?.dates?.[0]?.label,
    extent: work.physicalDescription || undefined,
  };
}

export type ArchiveCategoryWorksResult = {
  works: ArchiveCategoryWorkCard[];
  totalResults: number;
  totalPages: number;
  pageSize: number;
  // Surfaced via apiToolbarLinks so staff can debug the underlying query.
  requestUrl: string;
};

export type ArchiveCategoryWorksSortField = 'title' | 'production.dates';
export type SortOrder = 'asc' | 'desc';

const isSortOrder = (value: unknown): value is SortOrder =>
  value === 'asc' || value === 'desc';

/**
 * Anything other than a date sort resolves to title A-Z, the page's default,
 * so missing or unknown params never error.
 */
export function getArchiveCategoryWorksSort({
  sort,
  sortOrder,
}: {
  sort?: string | string[];
  sortOrder?: string | string[];
}): { sort: ArchiveCategoryWorksSortField; sortOrder: SortOrder } {
  if (sort === 'production.dates') {
    return {
      sort,
      sortOrder: isSortOrder(sortOrder) ? sortOrder : 'desc',
    };
  }

  // The sort control only offers A-Z for titles, so a Z-A request is ignored
  // rather than showing results the control can't label
  return { sort: 'title', sortOrder: 'asc' };
}

export async function fetchArchiveCategoryWorks({
  id,
  page,
  pageSize = 24,
  sort,
  sortOrder,
}: {
  id: string;
  page: number;
  pageSize?: number;
  sort: ArchiveCategoryWorksSortField;
  sortOrder: SortOrder;
}): Promise<ArchiveCategoryWorksResult | WellcomeApiError> {
  const result = await catalogueQuery<unknown, Work>('works', {
    pageSize,
    params: {
      'archive.category': id,
      'collection.isRoot': 'true',
      workType: 'h,b,hdig',
      include: 'contributors,production',
      sort,
      sortOrder,
      page,
    },
  });

  if (result.type === 'Error') {
    return result;
  }

  return {
    works: result.results.map(toArchiveCategoryWorkCard),
    totalResults: result.totalResults,
    totalPages: result.totalPages,
    pageSize: result.pageSize,
    requestUrl: result._requestUrl,
  };
}

const RELATED_ARCHIVES_PAGE_SIZE = 100;

export async function getRelatedArchives({
  work,
  shouldUseStagingApi,
  pipelineCluster,
}: {
  work: Work;
  shouldUseStagingApi?: boolean;
  pipelineCluster?: string | null;
}): Promise<ArchiveCategoryWorkCard[]> {
  const { contributorId, subjectIds } = getRelatedArchivesQueryIds(work);

  const queryArchiveRoots = (filter: Record<string, string>) =>
    catalogueQuery<unknown, Work>('works', {
      shouldUseStagingApi,
      pipelineCluster,
      pageSize: RELATED_ARCHIVES_PAGE_SIZE,
      params: {
        ...filter,
        'collection.isRoot': 'true',
        workType: 'h,hdig',
        include: 'contributors,production,subjects,identifiers,collection',
      },
    });

  const [contributorResults, subjectResults] = await Promise.all([
    contributorId
      ? queryArchiveRoots({ 'contributors.agent': contributorId })
      : undefined,
    subjectIds.length > 0
      ? queryArchiveRoots({ subjects: subjectIds.join(',') })
      : undefined,
  ]);

  // A failed query (already logged) counts as no matches, so the other one
  // can still fill the tab
  const resultsOf = (response: typeof contributorResults) =>
    response?.type === 'ResultList' ? response.results : [];

  return rankRelatedArchives({
    currentWorkId: work.id,
    contributorId,
    subjectIds,
    works: [
      ...resultsOf(contributorResults),
      ...resultsOf(subjectResults),
    ].filter(isArchiveCollectionRoot),
  }).map(toArchiveCategoryWorkCard);
}

export const ARCHIVE_COLLECTION_CONTENTS_PAGE_SIZE = 50;

// From this many rows up, paging through the whole archive 50 rows at a time
// isn't practical, so the
// contents tree switches to the one the work page sidebar uses: first level
// open, each folder's children fetched when it's opened.
export const LARGE_ARCHIVE_ROW_THRESHOLD = 300;

type ArchiveCollectionContentsPage = {
  results: Work[];
  totalPages: number;
  totalResults: number;
};

export async function getArchiveCollectionContents(
  collectionRootId: string,
  page: number,
  shouldUseStagingApi?: boolean,
  pipelineCluster?: string | null
): Promise<ArchiveCollectionContentsPage | undefined> {
  const response = await getWorks({
    params: {
      'collection.root': collectionRootId,
      sort: 'collectionPath',
      sortOrder: 'asc',
      page,
    },
    pageSize: ARCHIVE_COLLECTION_CONTENTS_PAGE_SIZE,
    // For the Access column, which reads each work's item access methods
    extraIncludes: ['items'],
    shouldUseStagingApi,
    pipelineCluster,
  });

  return response.type === 'ResultList'
    ? {
        results: response.results,
        totalPages: response.totalPages,
        totalResults: response.totalResults,
      }
    : undefined;
}

// The works API's largest page size
const MAX_PAGE_SIZE = 100;

// Half a page, so a batch's results still fit on one page if some of its
// reference numbers also match other works' identifiers. We haven't seen that
// happen, but only the first page is fetched.
const REFERENCE_NUMBER_BATCH_SIZE = 50;

// The catalogue API answers 414 to URLs much past 2,000 characters, which
// 100 deeply nested reference numbers (e.g. JDW/2/8/1/123) easily make once
// encoded. This leaves room for the rest of the URL.
const MAX_ENCODED_IDENTIFIERS_LENGTH = 1500;

function batchReferenceNumbers(referenceNumbers: string[]): string[][] {
  const batches: string[][] = [];
  let batch: string[] = [];
  let encodedLength = 0;

  referenceNumbers.forEach(referenceNumber => {
    // Quoted, so a reference number containing a comma isn't split in two.
    // The +3 is the encoded comma that joins it to the one before.
    const length = encodeURIComponent(`"${referenceNumber}"`).length + 3;
    if (
      batch.length > 0 &&
      (batch.length === REFERENCE_NUMBER_BATCH_SIZE ||
        encodedLength + length > MAX_ENCODED_IDENTIFIERS_LENGTH)
    ) {
      batches.push(batch);
      batch = [];
      encodedLength = 0;
    }
    batch.push(`"${referenceNumber}"`);
    encodedLength += length;
  });
  if (batch.length > 0) batches.push(batch);

  return batches;
}

/**
 * Fetches works, with their items, by reference number. The identifiers
 * filter matches any identifier value, so the results can include works
 * that aren't the ones you meant: match them back by id. A batch that fails
 * is left out, so its works are just missing from the results.
 */
export async function getWorksByReferenceNumbers(
  referenceNumbers: string[],
  shouldUseStagingApi?: boolean,
  pipelineCluster?: string | null
): Promise<Work[]> {
  const responses = await Promise.all(
    batchReferenceNumbers(referenceNumbers).map(batch =>
      getWorks({
        params: { identifiers: batch },
        pageSize: MAX_PAGE_SIZE,
        // Only items are needed for the Access column (availabilities come
        // back regardless), and the usual includes more than double the size
        isMinimalIncludes: true,
        extraIncludes: ['items'],
        shouldUseStagingApi,
        pipelineCluster,
      })
    )
  );

  return responses.flatMap(response =>
    response.type === 'ResultList' ? response.results : []
  );
}

export type ArchiveCollectionAccessCounts = {
  onlineCount: number;
  requestableCount: number;
  // Every work in the archive, so the contents tab can tell up front whether
  // it's over LARGE_ARCHIVE_ROW_THRESHOLD
  rowCount: number;
};

// Uses the availabilities "online" bucket rather than the view-online access
// method, which also includes restricted and closed digital items.
//
// Summing the two request buckets could count a work with both kinds of item twice:
// That only impacts 222 works catalogue-wide and no archives and manuscripts (December 2026).
// An exact count would need a second API call filtered to both methods (since the filter would also skew the online count if added to this one).
export async function getArchiveCollectionAccessCounts(
  collectionRootId: string,
  shouldUseStagingApi?: boolean,
  pipelineCluster?: string | null
): Promise<ArchiveCollectionAccessCounts | undefined> {
  const response = await catalogueQuery<unknown, Work>('works', {
    params: {
      'collection.root': collectionRootId,
      aggregations: [
        'availabilities',
        'items.locations.accessConditions.method',
      ],
    },
    pageSize: 1,
    shouldUseStagingApi,
    pipelineCluster,
  });

  if (response.type === 'Error' || !response.aggregations) return undefined;

  const bucketCount = (
    buckets: { count: number; data: { id: string } }[] | undefined,
    id: string
  ) => buckets?.find(bucket => bucket.data.id === id)?.count ?? 0;

  const availabilityBuckets = response.aggregations.availabilities.buckets;
  const accessMethodBuckets =
    response.aggregations['items.locations.accessConditions.method']?.buckets;

  return {
    rowCount: response.totalResults,
    onlineCount: bucketCount(availabilityBuckets, 'online'),
    requestableCount:
      bucketCount(accessMethodBuckets, 'online-request') +
      bucketCount(accessMethodBuckets, 'manual-request'),
  };
}

export async function getWorkItemsClientSide(
  workId: string,
  signal: AbortSignal | null
): Promise<ItemsList | WellcomeApiError> {
  // passing credentials: 'same-origin' ensures we pass the cookies to
  // the API; in particular the toggle cookies
  const response = await fetch(`/api/works/items/${workId}`, {
    signal,
    credentials: 'same-origin',
  });

  const items = await response.json();
  return items;
}
