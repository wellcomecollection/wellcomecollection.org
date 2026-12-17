import { Work } from '@weco/content/services/wellcome/catalogue/types';
import { isAvailableOnline } from '@weco/content/utils/works';
import { getAriaLabel } from '@weco/content/views/pages/works/work/NestedList';
import {
  TreeDataWork,
  UiTree,
  UiTreeNode,
} from '@weco/content/views/pages/works/work/work.types';

const CANT_BE_REQUESTED = "Can't be requested";

// Checked in order, so a work with items accessed in more than one way gets
// the most accessible label. "View online" isn't here because it comes from
// availabilities rather than the view-online method, which also covers
// closed and restricted digital items.
const accessMethodLabels: { methodIds: string[]; label: string }[] = [
  { methodIds: ['online-request', 'open-shelves'], label: 'View in person' },
  { methodIds: ['manual-request'], label: 'Request item' },
  { methodIds: ['not-requestable'], label: CANT_BE_REQUESTED },
];

/**
 * The label for a row's Access column. Collections, sections and series
 * have no items of their own, so they get undefined. A work whose items
 * have none of the access methods we label (e.g. only a closed or
 * restricted digital copy, or no items at all) can't be requested on our
 * site, so it says so.
 */
export function getAccessLabel(work: TreeDataWork): string | undefined {
  if (work.type !== 'Work') return undefined;
  if (isAvailableOnline(work)) return 'View online';

  const methodIds = new Set(
    // The catalogue API spec marks locations and accessConditions as
    // optional, though our hand-written types say they're always there
    (work.items ?? []).flatMap(item =>
      (item.locations ?? []).flatMap(location =>
        (location.accessConditions ?? []).flatMap(condition =>
          condition.method ? [condition.method.id] : []
        )
      )
    )
  );

  return (
    accessMethodLabels.find(({ methodIds: ids }) =>
      ids.some(id => methodIds.has(id))
    )?.label ?? CANT_BE_REQUESTED
  );
}

// Rows built from `parts` (in large archives) have no items until they're
// fetched separately, so their access isn't known yet.
const isAwaitingItems = (work: TreeDataWork) =>
  work.type === 'Work' && work.items === undefined;

/** What a row's Access cell shows: empty while its items are still unknown. */
export function getAccessCellText(work: TreeDataWork): string {
  if (isAwaitingItems(work)) return '';
  return getAccessLabel(work) ?? '--';
}

/** Every Work row in the tree whose items haven't been fetched yet. */
export function getRowsAwaitingItems(tree: UiTree): TreeDataWork[] {
  return tree.flatMap(node => [
    ...(isAwaitingItems(node.data as TreeDataWork)
      ? [node.data as TreeDataWork]
      : []),
    ...(node.children ? getRowsAwaitingItems(node.children) : []),
  ]);
}

/**
 * Copies items and availabilities from worksById onto the matching rows
 * that don't have them yet. Returns the same tree when there's nothing to
 * copy, so a caller can skip updating state.
 */
export function addItemsToTree(
  tree: UiTree,
  worksById: Map<string, Work>
): UiTree {
  let hasChanged = false;

  const updatedTree = tree.map(node => {
    const data = node.data as TreeDataWork;
    const work = isAwaitingItems(data) ? worksById.get(data.id) : undefined;
    const children = node.children && addItemsToTree(node.children, worksById);

    if (!work && children === node.children) return node;

    hasChanged = true;
    return {
      ...node,
      children,
      data: work
        ? {
            ...data,
            items: work.items ?? [],
            availabilities: work.availabilities,
          }
        : data,
    };
  });

  return hasChanged ? updatedTree : tree;
}

// The column header is aria-hidden, so each row's label reads out its cells
export function getRowAriaLabelWithAccess(item: UiTreeNode): string {
  const work = item.data as TreeDataWork;

  // Matches the blank Access cell, rather than announcing a label for items
  // we don't know about yet
  const accessLabel = isAwaitingItems(work) ? undefined : getAccessLabel(work);
  const label = getAriaLabel(item);
  return accessLabel ? `${label}, ${accessLabel}` : label;
}
