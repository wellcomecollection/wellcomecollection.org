import { isAvailableOnline } from '@weco/content/utils/works';
import { getAriaLabel } from '@weco/content/views/pages/works/work/NestedList';
import {
  TreeDataWork,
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

// The column header is aria-hidden, so each row's label reads out its cells
export function getRowAriaLabelWithAccess(item: UiTreeNode): string {
  const accessLabel = getAccessLabel(item.data as TreeDataWork);
  const label = getAriaLabel(item);
  return accessLabel ? `${label}, ${accessLabel}` : label;
}
