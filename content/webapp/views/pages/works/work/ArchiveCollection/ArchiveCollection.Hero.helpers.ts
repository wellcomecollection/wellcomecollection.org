import { pluralize } from '@weco/common/utils/grammar';
import { ArchiveCollectionAccessCounts } from '@weco/content/services/wellcome/catalogue/works';

export function getAccessSummary({
  onlineCount,
  requestableCount,
}: Pick<
  ArchiveCollectionAccessCounts,
  'onlineCount' | 'requestableCount'
>): string {
  if (onlineCount > 0)
    return `${pluralize(onlineCount, 'item')} available online`;
  if (requestableCount > 0)
    return `${pluralize(requestableCount, 'item')} available by request`;
  return `${pluralize(0, 'item')} available online`;
}
