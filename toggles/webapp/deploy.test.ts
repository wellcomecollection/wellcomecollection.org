import { S3Client } from '@aws-sdk/client-s3';

import {
  deploy,
  withDefaultPhaseUnmodified,
  withDefaultValuesUnmodified,
} from './deploy';
import {
  FeatureFlagDefinition,
  PhasedFlagDefinition,
  PublishedFeatureFlag,
  PublishedPhasedFlag,
} from './toggles';

jest.mock('./s3-utils');
const mockTestOne = {
  id: 'testOne',
  title: 'Test one',
  description: 'A test',
  enrolment: 100,
  split: 50,
  paths: ['/works'],
};
const mockTests: unknown[] = [mockTestOne];
// A getter, as jest hoists this above mockTests
jest.mock('./tests', () => ({
  __esModule: true,
  get default() {
    return mockTests;
  },
}));
const s3 = jest.requireMock('./s3-utils');

function getPublishedToggle(id: number): PublishedFeatureFlag {
  return {
    id: `toggle-${id}`,
    title: `title-${id}`,
    description: `description-${id}`,
    defaultValue: true,
    type: 'permanent',
  };
}

function getToggleDefinition(id: number): FeatureFlagDefinition {
  return {
    id: `toggle-${id}`,
    title: `title-${id}`,
    description: `description-${id}`,
    initialValue: true,
    type: 'permanent',
  };
}

it('adds a new toggle definition', () => {
  const remote = [getPublishedToggle(1), getPublishedToggle(2)];
  const definitions = [
    getToggleDefinition(1),
    getToggleDefinition(2),
    getToggleDefinition(3),
  ];
  const newRemote = withDefaultValuesUnmodified(remote, definitions);

  const expected = [
    getPublishedToggle(1),
    getPublishedToggle(2),
    getPublishedToggle(3),
  ];

  expect(newRemote).toStrictEqual(expected);
});

it('drops a toggle no longer in the local definitions', () => {
  const remote = [getPublishedToggle(1)];
  const definitions = [getToggleDefinition(1), getToggleDefinition(3)];

  const newRemote = withDefaultValuesUnmodified(remote, definitions);

  const expected = [getPublishedToggle(1), getPublishedToggle(3)];

  expect(newRemote).toStrictEqual(expected);
});

it('updates existing toggles leaving defaultValue unmodified', () => {
  const remote: PublishedFeatureFlag[] = [
    {
      id: 'id-1',
      title: 'title1',
      description: 'description1',
      defaultValue: true,
      type: 'permanent',
    },
    {
      id: 'id-2',
      title: 'title2',
      description: 'description2',
      defaultValue: true,
      type: 'permanent',
    },
    {
      id: 'id-3',
      title: 'title3',
      description: 'description3',
      defaultValue: true,
      type: 'permanent',
    },
  ];

  const definitions: FeatureFlagDefinition[] = [
    {
      id: 'id-1',
      title: 'updated title1',
      description: 'updated description1',
      initialValue: false,
      type: 'permanent',
    },
    {
      id: 'id-2',
      title: 'updated title2',
      description: 'updated description2',
      initialValue: false,
      type: 'permanent',
    },
    {
      id: 'id-3',
      title: 'title3',
      description: 'description3',
      initialValue: true,
      type: 'permanent',
    },
  ];

  const newRemote = withDefaultValuesUnmodified(remote, definitions);

  const expected: PublishedFeatureFlag[] = [
    {
      id: 'id-1',
      title: 'updated title1',
      description: 'updated description1',
      defaultValue: true,
      type: 'permanent',
    },
    {
      id: 'id-2',
      title: 'updated title2',
      description: 'updated description2',
      defaultValue: true,
      type: 'permanent',
    },
    {
      id: 'id-3',
      title: 'title3',
      description: 'description3',
      defaultValue: true,
      type: 'permanent',
    },
  ];

  expect(newRemote).toStrictEqual(expected);
});

describe('withDefaultPhaseUnmodified', () => {
  const phases = [
    { id: 'mvp', label: 'MVP', description: 'mvp phase' },
    { id: 'phase2', label: 'Phase 2', description: 'phase2 phase' },
  ];

  function getPhasedFlagDefinition(id: number): PhasedFlagDefinition {
    return {
      id: `flag-${id}`,
      title: `title-${id}`,
      description: `description-${id}`,
      type: 'permanent',
      phases,
    };
  }

  function getPublishedPhasedFlag(
    id: number,
    defaultPhase: string | null
  ): PublishedPhasedFlag {
    return {
      id: `flag-${id}`,
      title: `title-${id}`,
      description: `description-${id}`,
      type: 'permanent',
      phases,
      defaultPhase,
    };
  }

  it('starts a new phased flag with defaultPhase null', () => {
    const newRemote = withDefaultPhaseUnmodified(
      [],
      [getPhasedFlagDefinition(1)]
    );

    expect(newRemote).toStrictEqual([getPublishedPhasedFlag(1, null)]);
  });

  it('starts a new phased flag at its initialPhase when it has one', () => {
    const newRemote = withDefaultPhaseUnmodified(
      [],
      [{ ...getPhasedFlagDefinition(1), initialPhase: 'mvp' }]
    );

    expect(newRemote).toStrictEqual([getPublishedPhasedFlag(1, 'mvp')]);
  });

  it("throws when initialPhase does not match any of the flag's phases", () => {
    expect(() =>
      withDefaultPhaseUnmodified(
        [],
        [{ ...getPhasedFlagDefinition(1), initialPhase: 'not-a-real-phase' }]
      )
    ).toThrow(
      'flag-1: initialPhase "not-a-real-phase" isn\'t one of this flag\'s phases (mvp, phase2).'
    );
  });

  it('ignores initialPhase once a flag is already published', () => {
    const remote = [getPublishedPhasedFlag(1, null)];
    const definitions = [
      { ...getPhasedFlagDefinition(1), initialPhase: 'mvp' },
    ];

    const newRemote = withDefaultPhaseUnmodified(remote, definitions);

    expect(newRemote).toStrictEqual([getPublishedPhasedFlag(1, null)]);
  });

  it('preserves an existing defaultPhase across a redeploy', () => {
    const remote = [getPublishedPhasedFlag(1, 'phase2')];
    const definitions = [
      {
        ...getPhasedFlagDefinition(1),
        title: 'updated title',
        description: 'updated description',
      },
    ];

    const newRemote = withDefaultPhaseUnmodified(remote, definitions);

    expect(newRemote).toStrictEqual([
      {
        ...getPublishedPhasedFlag(1, 'phase2'),
        title: 'updated title',
        description: 'updated description',
      },
    ]);
  });

  it('drops a phased flag no longer in the local definitions', () => {
    const remote = [
      getPublishedPhasedFlag(1, 'mvp'),
      getPublishedPhasedFlag(2, 'mvp'),
    ];
    const definitions = [getPhasedFlagDefinition(1)];

    const newRemote = withDefaultPhaseUnmodified(remote, definitions);

    expect(newRemote).toStrictEqual([getPublishedPhasedFlag(1, 'mvp')]);
  });

  it('keeps a defaultPhase that no longer matches any phase, without crashing', () => {
    const remote = [getPublishedPhasedFlag(1, 'removedPhase')];
    const definitions = [getPhasedFlagDefinition(1)];

    const newRemote = withDefaultPhaseUnmodified(remote, definitions);

    expect(newRemote).toStrictEqual([
      getPublishedPhasedFlag(1, 'removedPhase'),
    ]);
  });

  it('sets dateCreated but omits dateActivated while nothing is public', () => {
    const newRemote = withDefaultPhaseUnmodified(
      [],
      [{ ...getPhasedFlagDefinition(1), type: 'experimental' }]
    );

    expect(newRemote[0].dateCreated).toEqual(expect.any(String));
    expect('dateActivated' in newRemote[0]).toBe(false);
  });

  it('sets dateActivated once a phase becomes the default', () => {
    const remote: PublishedPhasedFlag[] = [
      {
        ...getPublishedPhasedFlag(1, 'mvp'),
        type: 'experimental',
        dateCreated: '2020-01-01T00:00:00.000Z',
      },
    ];
    const definitions: PhasedFlagDefinition[] = [
      { ...getPhasedFlagDefinition(1), type: 'experimental' },
    ];

    const newRemote = withDefaultPhaseUnmodified(remote, definitions);

    expect(newRemote[0].dateCreated).toBe('2020-01-01T00:00:00.000Z');
    expect(newRemote[0].dateActivated).toEqual(expect.any(String));
  });

  it('omits dateCreated and dateActivated entirely for a non-experimental flag', () => {
    const newRemote = withDefaultPhaseUnmodified(
      [],
      [getPhasedFlagDefinition(1)]
    );

    expect('dateCreated' in newRemote[0]).toBe(false);
    expect('dateActivated' in newRemote[0]).toBe(false);
  });
});

describe('deploy', () => {
  const client = {} as S3Client;
  let writes: string[];

  beforeEach(() => {
    jest.clearAllMocks();
    writes = [];
    jest.spyOn(console, 'info').mockImplementation(() => {});
    s3.getTogglesObjectWithEtag.mockResolvedValue({
      toggles: { featureFlags: [], phasedFlags: [], tests: [], modes: [] },
      etag: '"t"',
    });
    s3.getTestsObject.mockResolvedValue({
      file: { tests: [] },
      etag: undefined,
    });
    s3.putTestsObject.mockImplementation(async () => {
      writes.push('tests.json');
    });
    s3.invalidateTestsObject.mockImplementation(async () => {
      writes.push('invalidate tests.json');
    });
    s3.putTogglesObject.mockImplementation(async () => {
      writes.push('toggles.json');
      return { $metadata: { httpStatusCode: 200 } };
    });
  });

  it('records a new test in tests.json before listing it in toggles.json', async () => {
    await deploy(client);
    expect(writes).toEqual([
      'tests.json',
      'invalidate tests.json',
      'toggles.json',
    ]);
    const [, tests] = s3.putTestsObject.mock.calls[0];
    expect(tests.file.tests[0]).toMatchObject({
      id: 'testOne',
      state: 'ready',
    });
    expect(tests.etag).toBeUndefined();
    const [, toggles, etag] = s3.putTogglesObject.mock.calls[0];
    expect(toggles.tests).toEqual([
      { id: 'testOne', title: 'Test one', paths: ['/works'], state: 'ready' },
    ]);
    // So a test command that wrote toggles.json since makes this fail
    expect(etag).toBe('"t"');
  });

  it('leaves tests.json alone when nothing in it changes, but invalidates it again', async () => {
    await deploy(client);
    const [, deployed] = s3.putTestsObject.mock.calls[0];
    s3.getTestsObject.mockResolvedValue({ file: deployed.file, etag: '"1"' });
    writes = [];
    await deploy(client);
    expect(writes).toEqual(['invalidate tests.json', 'toggles.json']);
  });

  it('publishes tests.json on the first deploy even with no tests', async () => {
    mockTests.length = 0;
    try {
      await deploy(client);
    } finally {
      mockTests.push(mockTestOne);
    }
    expect(writes).toEqual([
      'tests.json',
      'invalidate tests.json',
      'toggles.json',
    ]);
    const [, tests] = s3.putTestsObject.mock.calls[0];
    expect(tests).toEqual({ file: { tests: [] }, etag: undefined });
  });

  it('writes nothing when it refuses to drop a running test', async () => {
    s3.getTestsObject.mockResolvedValue({
      file: {
        tests: [
          {
            id: 'otherTest',
            title: 'Other test',
            description: 'Gone from tests.ts',
            enrolment: 100,
            split: 50,
            paths: ['/events'],
            state: 'running',
            running: { version: 1, enrolment: 100, split: 50 },
            decision: null,
            history: [],
          },
        ],
      },
      etag: '"1"',
    });
    await expect(deploy(client)).rejects.toThrow(/Finish it/);
    expect(writes).toEqual([]);
  });
});
