/**
 * @jest-environment node
 */
import {
  wellcomeApiFetch,
  wellcomeApiQuery,
} from '@weco/content/services/wellcome';
import {
  getArchiveCollectionAccessCounts,
  getWork,
  getWorks,
  getWorksByReferenceNumbers,
} from '@weco/content/services/wellcome/catalogue/works';

// Mock the wellcomeApiQuery function so we can inspect the URLs we query
jest.mock('@weco/content/services/wellcome', () => ({
  ...jest.requireActual('@weco/content/services/wellcome'),
  wellcomeApiQuery: jest.fn(),
  wellcomeApiFetch: jest.fn(),
}));

const mockWellcomeApiQuery = wellcomeApiQuery as jest.MockedFunction<
  typeof wellcomeApiQuery
>;

it('returns a 404 Not Found for a work ID that’s not alphanumeric', () => {
  const id = 'a\u200Bb';

  getWork({ id, shouldUseStagingApi: false }).then(result => {
    expect(result).toStrictEqual({
      errorType: 'http',
      httpStatus: 404,
      label: 'Not Found',
      description: '',
      type: 'Error',
    });
  });
});

describe('getWork: API errors', () => {
  const mockWellcomeApiFetch = wellcomeApiFetch as jest.MockedFunction<
    typeof wellcomeApiFetch
  >;

  const apiErrorResponse = (httpStatus: number) =>
    ({
      status: httpStatus,
      json: () =>
        Promise.resolve({
          type: 'Error',
          errorType: 'http',
          httpStatus,
          label: 'Error',
          description: '',
        }),
    }) as unknown as Response;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns a 500 error, and logs it, when the request fails', async () => {
    mockWellcomeApiFetch.mockRejectedValue(new TypeError('fetch failed'));

    const result = await getWork({
      id: 'a2pjqhmz',
      shouldUseStagingApi: false,
    });

    expect(result).toMatchObject({ type: 'Error', httpStatus: 500 });
    expect(console.error).toHaveBeenCalled();
  });

  it('logs an API error', async () => {
    mockWellcomeApiFetch.mockResolvedValue(apiErrorResponse(500));

    const result = await getWork({
      id: 'a2pjqhmz',
      shouldUseStagingApi: false,
    });

    expect(result).toMatchObject({ type: 'Error', httpStatus: 500 });
    expect(console.warn).toHaveBeenCalled();
  });

  it('returns a 414 without logging it', async () => {
    mockWellcomeApiFetch.mockResolvedValue(apiErrorResponse(414));

    const result = await getWork({
      id: 'a2pjqhmz',
      shouldUseStagingApi: false,
    });

    expect(result).toMatchObject({ type: 'Error', httpStatus: 414 });
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('getWorks: the cataloguePipeline mode toggle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWellcomeApiQuery.mockResolvedValue({
      type: 'ResultList',
      httpStatus: 200,
      _requestUrl: '',
    });
  });

  it('adds elasticCluster=<mode value> to the query when the mode is set', async () => {
    await getWorks({
      params: { query: 'sheep' },
      pipelineCluster: 'axiell-collections-testing',
    });

    const [url] = mockWellcomeApiQuery.mock.calls[0];
    expect(url).toContain('elasticCluster=axiell-collections-testing');
  });

  it('doesn’t add elasticCluster to the query when the mode is unset', async () => {
    await getWorks({ params: { query: 'sheep' } });

    const [url] = mockWellcomeApiQuery.mock.calls[0];
    expect(url).not.toContain('elasticCluster');
  });
});

describe('getWorks: includes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWellcomeApiQuery.mockResolvedValue({
      type: 'ResultList',
      httpStatus: 200,
      _requestUrl: '',
    });
  });

  it('asks for the usual includes by default', async () => {
    await getWorks({ params: { query: 'sheep' } });

    const url = new URL(mockWellcomeApiQuery.mock.calls[0][0]);
    expect(url.searchParams.get('include')).toBe(
      'production,contributors,partOf,collection,identifiers'
    );
  });

  it('asks for no includes when isMinimalIncludes is set', async () => {
    await getWorks({ params: { query: 'sheep' }, isMinimalIncludes: true });

    const url = new URL(mockWellcomeApiQuery.mock.calls[0][0]);
    expect(url.searchParams.has('include')).toBe(false);
  });

  it('adds extraIncludes to the usual includes', async () => {
    await getWorks({ params: { query: 'sheep' }, extraIncludes: ['items'] });

    const url = new URL(mockWellcomeApiQuery.mock.calls[0][0]);
    expect(url.searchParams.get('include')).toBe(
      'production,contributors,partOf,collection,identifiers,items'
    );
  });

  it('adds extraIncludes on their own when isMinimalIncludes is set', async () => {
    await getWorks({
      params: { query: 'sheep' },
      isMinimalIncludes: true,
      extraIncludes: ['items'],
    });

    const url = new URL(mockWellcomeApiQuery.mock.calls[0][0]);
    expect(url.searchParams.get('include')).toBe('items');
  });
});

describe('getWorksByReferenceNumbers', () => {
  const resultList = (ids: string[]) => ({
    type: 'ResultList',
    results: ids.map(id => ({ id })),
    httpStatus: 200,
    _requestUrl: '',
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks for the reference numbers, quoted, with only items', async () => {
    mockWellcomeApiQuery.mockResolvedValue(resultList(['a', 'b']));

    const works = await getWorksByReferenceNumbers(['PP/CRI/K/1', 'A, B/2']);

    const url = new URL(mockWellcomeApiQuery.mock.calls[0][0]);
    expect(url.searchParams.get('identifiers')).toBe('"PP/CRI/K/1","A, B/2"');
    expect(url.searchParams.get('include')).toBe('items');
    expect(works?.map(work => work.id)).toEqual(['a', 'b']);
  });

  it('splits more than 50 reference numbers into batches, each asking for a full page', async () => {
    mockWellcomeApiQuery.mockResolvedValue(resultList([]));

    await getWorksByReferenceNumbers(
      Array.from({ length: 52 }, (_, i) => `REF/${i}`)
    );

    expect(mockWellcomeApiQuery).toHaveBeenCalledTimes(2);
    const url = new URL(mockWellcomeApiQuery.mock.calls[0][0]);
    expect(url.searchParams.get('pageSize')).toBe('100');
  });

  it('starts a new batch before the URL gets too long for the API', async () => {
    mockWellcomeApiQuery.mockResolvedValue(resultList([]));

    // The JDW/2/8/1 folder's 420 children: 100 of these made a 414
    await getWorksByReferenceNumbers(
      Array.from({ length: 100 }, (_, i) => `JDW/2/8/1/${i + 100}`)
    );

    expect(mockWellcomeApiQuery.mock.calls.length).toBeGreaterThan(1);
    mockWellcomeApiQuery.mock.calls.forEach(([url]) => {
      const identifiers = new URL(url).searchParams.get('identifiers') ?? '';
      expect(encodeURIComponent(identifiers).length).toBeLessThanOrEqual(1500);
    });
  });

  it("keeps the works from batches that succeed when one doesn't", async () => {
    mockWellcomeApiQuery
      .mockResolvedValueOnce(resultList(['a']))
      .mockResolvedValueOnce({
        type: 'Error',
        errorType: 'http',
        httpStatus: 414,
        label: 'URI Too Long',
        description: '',
      });

    const works = await getWorksByReferenceNumbers(
      Array.from({ length: 51 }, (_, i) => `REF/${i}`)
    );

    expect(works.map(work => work.id)).toEqual(['a']);
  });
});

describe('getArchiveCollectionAccessCounts', () => {
  const buckets = (counts: Record<string, number>) => ({
    type: 'Aggregation',
    buckets: Object.entries(counts).map(([id, count]) => ({
      count,
      data: { id, label: id, type: 'Availability' },
      type: 'AggregationBucket',
    })),
  });

  const mockAggregations = ({
    availabilities = {},
    accessMethods = {},
    totalResults = 0,
  }: {
    availabilities?: Record<string, number>;
    accessMethods?: Record<string, number>;
    totalResults?: number;
  }) =>
    // wellcomeApiQuery is typed as returning only the envelope fields, so the
    // aggregations need a cast to get past it
    mockWellcomeApiQuery.mockResolvedValue({
      type: 'ResultList',
      httpStatus: 200,
      _requestUrl: '',
      totalResults,
      aggregations: {
        type: 'Aggregations',
        availabilities: buckets(availabilities),
        'items.locations.accessConditions.method': buckets(accessMethods),
      },
    } as Awaited<ReturnType<typeof wellcomeApiQuery>>);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks for both aggregations, filtered to the collection root', async () => {
    mockAggregations({});
    await getArchiveCollectionAccessCounts('chm5t55w');

    const [url] = mockWellcomeApiQuery.mock.calls[0];
    const params = new URL(url).searchParams;
    expect(params.get('collection.root')).toBe('chm5t55w');
    expect(params.get('aggregations')?.split(',')).toEqual(
      expect.arrayContaining([
        'availabilities',
        'items.locations.accessConditions.method',
      ])
    );
  });

  it('takes the online count from availabilities and sums both request methods', async () => {
    mockAggregations({
      totalResults: 10846,
      availabilities: { online: 4904, 'closed-stores': 5425 },
      accessMethods: {
        'view-online': 5377,
        'online-request': 5349,
        'manual-request': 12,
        'not-requestable': 76,
      },
    });

    expect(await getArchiveCollectionAccessCounts('chm5t55w')).toEqual({
      onlineCount: 4904,
      requestableCount: 5361,
      rowCount: 10846,
    });
  });

  // The API leaves out a bucket rather than returning one with a count of 0
  it('counts missing buckets as 0', async () => {
    mockAggregations({});

    expect(await getArchiveCollectionAccessCounts('aegabdcp')).toEqual({
      onlineCount: 0,
      requestableCount: 0,
      rowCount: 0,
    });
  });

  it('returns undefined when the API returns an error', async () => {
    mockWellcomeApiQuery.mockResolvedValue({
      type: 'Error',
      httpStatus: 500,
      _requestUrl: '',
    });

    expect(await getArchiveCollectionAccessCounts('chm5t55w')).toBeUndefined();
  });

  it('returns undefined when the response has no aggregations', async () => {
    mockWellcomeApiQuery.mockResolvedValue({
      type: 'ResultList',
      httpStatus: 200,
      _requestUrl: '',
    });

    expect(await getArchiveCollectionAccessCounts('chm5t55w')).toBeUndefined();
  });
});
