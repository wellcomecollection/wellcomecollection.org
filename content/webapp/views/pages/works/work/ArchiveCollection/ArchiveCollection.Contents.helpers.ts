import { isAvailableOnline } from '@weco/content/utils/works';
import { TreeDataWork } from '@weco/content/views/pages/works/work/work.types';

export const NO_ACCESS_LABEL = '--';

// Checked in order, so a work with items accessed in more than one way gets
// the most accessible label. "View online" isn't here because it comes from
// availabilities rather than the view-online method, which also covers
// closed and restricted digital items.
const accessMethodLabels: { methodIds: string[]; label: string }[] = [
  { methodIds: ['online-request', 'open-shelves'], label: 'View in person' },
  { methodIds: ['manual-request'], label: 'Request item' },
  { methodIds: ['not-requestable'], label: "Can't be requested" },
];

/**
 * The label for a row's Access column. Collections, sections and series
 * have no items of their own, so they get NO_ACCESS_LABEL, as does a work
 * whose items have none of the access methods we label.
 */
export function getAccessLabel(work: TreeDataWork): string {
  if (work.type !== 'Work') return NO_ACCESS_LABEL;
  if (isAvailableOnline(work)) return 'View online';

  const methodIds = new Set(
    (work.items ?? []).flatMap(item =>
      item.locations.flatMap(location =>
        location.accessConditions.flatMap(condition =>
          condition.method ? [condition.method.id] : []
        )
      )
    )
  );

  return (
    accessMethodLabels.find(({ methodIds: ids }) =>
      ids.some(id => methodIds.has(id))
    )?.label ?? NO_ACCESS_LABEL
  );
}
