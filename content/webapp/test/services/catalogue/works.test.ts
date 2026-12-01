import { wellcomeApiQuery } from '@weco/content/services/wellcome';
import {
  getArchiveCollectionAccessCounts,
  getWork,
  getWorks,
} from '@weco/content/services/wellcome/catalogue/works';

// Mock the wellcomeApiQuery function so we can inspect the URLs we query
jest.mock('@weco/content/services/wellcome', () => ({
  ...jest.requireActual('@weco/content/services/wellcome'),
  wellcomeApiQuery: jest.fn(),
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
  }: {
    availabilities?: Record<string, number>;
    accessMethods?: Record<string, number>;
  }) =>
    // wellcomeApiQuery is typed as returning only the envelope fields, so the
    // aggregations need a cast to get past it
    mockWellcomeApiQuery.mockResolvedValue({
      type: 'ResultList',
      httpStatus: 200,
      _requestUrl: '',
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
    });
  });

  // The API leaves out a bucket rather than returning one with a count of 0
  it('counts missing buckets as 0', async () => {
    mockAggregations({});

    expect(await getArchiveCollectionAccessCounts('aegabdcp')).toEqual({
      onlineCount: 0,
      requestableCount: 0,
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
