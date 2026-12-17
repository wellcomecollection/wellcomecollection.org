import { Work } from '@weco/content/services/wellcome/catalogue/types';
import { TreeDataWork } from '@weco/content/views/pages/works/work/work.types';

import {
  addItemsToTree,
  getAccessCellText,
  getAccessLabel,
  getRowAriaLabelWithAccess,
  getRowsAwaitingItems,
} from './ArchiveCollection.Contents.helpers';

const physicalItem = (methodId: string) => ({
  type: 'Item' as const,
  locations: [
    {
      type: 'PhysicalLocation' as const,
      locationType: {
        id: 'closed-stores',
        label: 'Closed stores',
        type: 'LocationType' as const,
      },
      label: 'Closed stores',
      accessConditions: [
        {
          type: 'AccessCondition' as const,
          method: {
            id: methodId,
            label: methodId,
            type: 'AccessMethod' as const,
          },
        },
      ],
    },
  ],
});

const makeWork = (overrides: Partial<TreeDataWork> = {}): TreeDataWork => ({
  id: 'ea65zvkq',
  title: 'Newspaper clipping',
  alternativeTitles: [],
  referenceNumber: 'PP/TLC/A.1/1',
  type: 'Work',
  availabilities: [],
  items: [],
  ...overrides,
});

const online = [
  { id: 'online', label: 'Online', type: 'Availability' as const },
];

describe('getAccessLabel', () => {
  it.each(['Collection', 'Section', 'Series'] as const)(
    'has no label for a %s',
    type => {
      expect(getAccessLabel(makeWork({ type }))).toBeUndefined();
    }
  );

  it('shows View online when the work is available online', () => {
    expect(
      getAccessLabel(
        makeWork({
          availabilities: online,
          items: [physicalItem('online-request')],
        })
      )
    ).toBe('View online');
  });

  it.each([
    ['online-request', 'View in person'],
    ['open-shelves', 'View in person'],
    ['manual-request', 'Request item'],
    ['not-requestable', "Can't be requested"],
  ])('maps the %s access method to %s', (methodId, label) => {
    expect(getAccessLabel(makeWork({ items: [physicalItem(methodId)] }))).toBe(
      label
    );
  });

  it('picks the most accessible label when items differ', () => {
    expect(
      getAccessLabel(
        makeWork({
          items: [
            physicalItem('not-requestable'),
            physicalItem('online-request'),
          ],
        })
      )
    ).toBe('View in person');
  });

  // e.g. a digitised item that's closed or restricted, so not online
  it("can't be requested when view-online is the only method and the work is not online", () => {
    expect(
      getAccessLabel(makeWork({ items: [physicalItem('view-online')] }))
    ).toBe("Can't be requested");
  });

  it("can't be requested when the work has no items", () => {
    expect(getAccessLabel(makeWork({ items: [] }))).toBe("Can't be requested");
  });

  it("can't be requested when the API leaves out locations or access conditions", () => {
    const noLocations = { type: 'Item' } as unknown as ReturnType<
      typeof physicalItem
    >;
    const noAccessConditions = physicalItem('online-request');
    delete (noAccessConditions.locations[0] as { accessConditions?: unknown })
      .accessConditions;

    expect(
      getAccessLabel(makeWork({ items: [noLocations, noAccessConditions] }))
    ).toBe("Can't be requested");
  });

  it("can't be requested when an item has no access conditions", () => {
    const item = physicalItem('online-request');
    item.locations[0].accessConditions = [];

    expect(getAccessLabel(makeWork({ items: [item] }))).toBe(
      "Can't be requested"
    );
  });
});

// Shaped like an entry in `parts`: no items or availabilities
const makePart = (id: string, type: TreeDataWork['type'] = 'Work') =>
  ({
    id,
    title: id,
    alternativeTitles: [],
    referenceNumber: `PP/CRI/K/1/${id}`,
    type,
  }) as TreeDataWork;

describe('getRowAriaLabelWithAccess', () => {
  it('adds the access label to the row label', () => {
    expect(
      getRowAriaLabelWithAccess({
        openStatus: false,
        data: makeWork({ items: [physicalItem('online-request')] }),
      })
    ).toBe(
      'Newspaper clipping, reference number PP/TLC/A.1/1, Item, View in person'
    );
  });

  it('leaves the row label alone when there is no access label', () => {
    expect(
      getRowAriaLabelWithAccess({
        openStatus: true,
        data: makeWork({ type: 'Section', referenceNumber: 'PP/TLC/A' }),
      })
    ).toBe('Newspaper clipping, reference number PP/TLC/A, Section');
  });

  it('leaves the access label out while the row is waiting for its items', () => {
    expect(
      getRowAriaLabelWithAccess({ openStatus: false, data: makePart('a') })
    ).toBe('a, reference number PP/CRI/K/1/a, Item');
  });
});

describe('getAccessCellText', () => {
  it('is empty for a work whose items have not been fetched', () => {
    expect(getAccessCellText(makePart('a'))).toBe('');
  });

  it('is -- for a folder, which never needs items', () => {
    expect(getAccessCellText(makePart('a', 'Section'))).toBe('--');
  });

  it("is Can't be requested for a fetched work with no matching access method", () => {
    expect(getAccessCellText(makeWork({ items: [] }))).toBe(
      "Can't be requested"
    );
  });

  it('is the access label once items are there', () => {
    expect(
      getAccessCellText(makeWork({ items: [physicalItem('manual-request')] }))
    ).toBe('Request item');
  });
});

describe('getRowsAwaitingItems', () => {
  it('finds works without items at any depth, skipping folders and fetched works', () => {
    const tree = [
      {
        openStatus: true,
        data: makePart('folder', 'Section'),
        children: [
          { openStatus: false, data: makePart('a') },
          { openStatus: false, data: makeWork({ id: 'fetched' }) },
        ],
      },
      { openStatus: false, data: makePart('b') },
    ];

    expect(getRowsAwaitingItems(tree).map(work => work.id)).toEqual(['a', 'b']);
  });
});

describe('addItemsToTree', () => {
  const fetchedWork = {
    id: 'a',
    items: [physicalItem('online-request')],
    availabilities: [],
  } as unknown as Work;

  it('copies items and availabilities onto the matching row', () => {
    const tree = [
      {
        openStatus: true,
        data: makePart('folder', 'Section'),
        children: [{ openStatus: false, data: makePart('a') }],
      },
    ];

    const updated = addItemsToTree(tree, new Map([['a', fetchedWork]]));

    expect(
      getAccessCellText(updated[0].children![0].data as TreeDataWork)
    ).toBe('View in person');
    expect((updated[0].children![0].data as TreeDataWork).referenceNumber).toBe(
      'PP/CRI/K/1/a'
    );
  });

  it('returns the same tree when there is nothing to copy', () => {
    const tree = [{ openStatus: false, data: makePart('b') }];

    expect(addItemsToTree(tree, new Map([['a', fetchedWork]]))).toBe(tree);
  });
});
