import { wellcomeApiError } from '@weco/content/services/wellcome';
import { catalogueQuery } from '@weco/content/services/wellcome/catalogue';
import {
  CatalogueResultsList,
  Work,
} from '@weco/content/services/wellcome/catalogue/types';
import { workFixture } from '@weco/content/test/fixtures/catalogueApi/work';

import { getArchiveCategoryWorksSort, getRelatedArchives } from './works';

jest.mock('@weco/content/services/wellcome/catalogue', () => ({
  ...jest.requireActual('@weco/content/services/wellcome/catalogue'),
  catalogueQuery: jest.fn(),
}));

const mockCatalogueQuery = catalogueQuery as jest.MockedFunction<
  typeof catalogueQuery
>;

describe('getArchiveCategoryWorksSort', () => {
  it('defaults to title A-Z when there are no sort params', () => {
    expect(getArchiveCategoryWorksSort({})).toEqual({
      sort: 'title',
      sortOrder: 'asc',
    });
  });

  it('uses the requested date sort order', () => {
    expect(
      getArchiveCategoryWorksSort({
        sort: 'production.dates',
        sortOrder: 'asc',
      })
    ).toEqual({ sort: 'production.dates', sortOrder: 'asc' });

    expect(
      getArchiveCategoryWorksSort({
        sort: 'production.dates',
        sortOrder: 'desc',
      })
    ).toEqual({ sort: 'production.dates', sortOrder: 'desc' });
  });

  it('sorts dates newest first when sortOrder is missing or invalid', () => {
    expect(getArchiveCategoryWorksSort({ sort: 'production.dates' })).toEqual({
      sort: 'production.dates',
      sortOrder: 'desc',
    });

    expect(
      getArchiveCategoryWorksSort({
        sort: 'production.dates',
        sortOrder: 'sideways',
      })
    ).toEqual({ sort: 'production.dates', sortOrder: 'desc' });
  });

  it('always sorts titles A-Z, ignoring a requested Z-A', () => {
    expect(
      getArchiveCategoryWorksSort({ sort: 'title', sortOrder: 'desc' })
    ).toEqual({ sort: 'title', sortOrder: 'asc' });
  });

  it('falls back to title A-Z when sort is missing or unknown', () => {
    expect(getArchiveCategoryWorksSort({ sortOrder: 'desc' })).toEqual({
      sort: 'title',
      sortOrder: 'asc',
    });

    expect(
      getArchiveCategoryWorksSort({ sort: 'nonsense', sortOrder: 'desc' })
    ).toEqual({ sort: 'title', sortOrder: 'asc' });
  });

  it('ignores repeated params rather than picking one', () => {
    expect(
      getArchiveCategoryWorksSort({
        sort: ['production.dates', 'title'],
        sortOrder: ['asc', 'desc'],
      })
    ).toEqual({ sort: 'title', sortOrder: 'asc' });
  });
});

describe('getRelatedArchives', () => {
  const teiIdentifier: Work['identifiers'][number] = {
    value: 'MS_1',
    identifierType: {
      id: 'tei-manuscript-id',
      label: 'TEI manuscript id',
      type: 'IdentifierType',
    },
    type: 'Identifier',
  };

  const archive = ({
    id,
    contributorId,
    subjectIds = [],
    totalParts = 5,
    isTeiManuscript = false,
  }: {
    id: string;
    contributorId?: string;
    subjectIds?: string[];
    totalParts?: number;
    isTeiManuscript?: boolean;
  }): Work => ({
    ...workFixture,
    id,
    title: `Archive ${id}`,
    referenceNumber: `REF/${id}`,
    workType: { id: 'h', label: 'Archives and manuscripts', type: 'Format' },
    contributors: contributorId
      ? [
          {
            agent: { id: contributorId, label: contributorId, type: 'Person' },
            roles: [],
            type: 'Contributor',
            primary: true,
          },
        ]
      : [],
    subjects: subjectIds.map(subjectId => ({
      id: subjectId,
      label: subjectId,
      concepts: [],
      type: 'Subject',
    })),
    identifiers: isTeiManuscript ? [teiIdentifier] : [],
    collection: {
      root: {
        id,
        title: `Archive ${id}`,
        alternativeTitles: [],
        totalParts,
        type: 'Collection',
      },
      isRoot: true,
    },
    production: [],
  });

  const resultList = (results: Work[]): CatalogueResultsList<Work> => ({
    type: 'ResultList',
    totalResults: results.length,
    totalPages: 1,
    results,
    pageSize: 100,
    prevPage: null,
    nextPage: null,
    _requestUrl: 'https://api.example.org/works',
  });

  const currentWork = archive({
    id: 'current',
    contributorId: 'person',
    subjectIds: ['s1', 's2'],
  });

  // Answers each of the two queries by the filter it was given
  const mockQueries = ({
    contributor,
    subjects,
  }: {
    contributor:
      ReturnType<typeof resultList> | ReturnType<typeof wellcomeApiError>;
    subjects:
      ReturnType<typeof resultList> | ReturnType<typeof wellcomeApiError>;
  }) =>
    mockCatalogueQuery.mockImplementation(async (_endpoint, { params }) =>
      'contributors.agent' in (params as Record<string, string>)
        ? contributor
        : subjects
    );

  const relatedIds = async (work = currentWork) =>
    (await getRelatedArchives({ work })).map(card => card.id);

  beforeEach(() => {
    mockCatalogueQuery.mockReset();
  });

  it('queries archive collection roots by contributor ID and by subject IDs', async () => {
    mockQueries({ contributor: resultList([]), subjects: resultList([]) });

    await getRelatedArchives({
      work: currentWork,
      shouldUseStagingApi: true,
      pipelineCluster: 'some-cluster',
    });

    const sharedOptions = {
      shouldUseStagingApi: true,
      pipelineCluster: 'some-cluster',
      pageSize: 100,
    };
    const sharedParams = {
      'collection.isRoot': 'true',
      workType: 'h,hdig',
      include: 'contributors,production,subjects,identifiers,collection',
    };

    expect(mockCatalogueQuery).toHaveBeenCalledTimes(2);
    expect(mockCatalogueQuery).toHaveBeenCalledWith('works', {
      ...sharedOptions,
      params: { ...sharedParams, 'contributors.agent': 'person' },
    });
    expect(mockCatalogueQuery).toHaveBeenCalledWith('works', {
      ...sharedOptions,
      params: { ...sharedParams, subjects: 's1,s2' },
    });
  });

  it('skips the contributor query when no contributor has an ID', async () => {
    mockQueries({
      contributor: resultList([]),
      subjects: resultList([archive({ id: 'a', subjectIds: ['s1'] })]),
    });

    expect(await relatedIds({ ...currentWork, contributors: [] })).toEqual([
      'a',
    ]);
    expect(mockCatalogueQuery).toHaveBeenCalledTimes(1);
  });

  it('keeps the subject matches when the contributor query fails', async () => {
    mockQueries({
      contributor: wellcomeApiError(),
      subjects: resultList([archive({ id: 'a', subjectIds: ['s1'] })]),
    });

    expect(await getRelatedArchives({ work: currentWork })).toEqual([
      expect.objectContaining({ id: 'a', label: 'REF/a', title: 'Archive a' }),
    ]);
  });

  it('keeps the contributor matches when the subject query fails', async () => {
    mockQueries({
      contributor: resultList([archive({ id: 'a', contributorId: 'person' })]),
      subjects: wellcomeApiError(),
    });

    expect(await relatedIds()).toEqual(['a']);
  });

  it('returns nothing when both queries fail', async () => {
    mockQueries({
      contributor: wellcomeApiError(),
      subjects: wellcomeApiError(),
    });

    expect(await relatedIds()).toEqual([]);
  });

  it('leaves out manuscripts and childless roots before cutting to the limit', async () => {
    // Share both subjects, so they'd rank above every real collection and
    // fill all 24 places if they were only filtered out afterwards
    const notCollections = Array.from({ length: 24 }, (_, i) =>
      archive({
        id: `not-collection-${i}`,
        subjectIds: ['s1', 's2'],
        ...(i % 2 === 0 ? { isTeiManuscript: true } : { totalParts: 0 }),
      })
    );
    const collections = Array.from({ length: 30 }, (_, i) =>
      archive({ id: `collection-${i}`, subjectIds: ['s1'] })
    );

    mockQueries({
      contributor: resultList([]),
      subjects: resultList([...notCollections, ...collections]),
    });

    const ids = await relatedIds();

    expect(ids).toHaveLength(24);
    expect(ids.every(id => id.startsWith('collection-'))).toBe(true);
  });
});
