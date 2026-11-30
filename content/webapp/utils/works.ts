import {
  AccessCondition,
  DigitalLocation,
  Location,
  Location as LocationType,
  PhysicalLocation,
} from '@weco/common/model/catalogue';
import { Label } from '@weco/common/model/labels';
import { LinkProps } from '@weco/common/model/link-props';
import { convertIiifImageUri } from '@weco/common/utils/convert-image-uri';
import {
  getCatalogueLicenseData,
  LicenseData,
} from '@weco/common/utils/licenses';
import { ApiToolbarLink } from '@weco/common/views/components/ApiToolbar';
import {
  Holding,
  Item,
  Note,
  PhysicalItem,
  RelatedWork,
  Work,
  Work as WorkType,
} from '@weco/content/services/wellcome/catalogue/types';
import {
  DownloadOption,
  TransformedManifest,
} from '@weco/content/types/manifest';
import { toConceptLink } from '@weco/content/views/components/ConceptLink';
import { toSearchWorksLink } from '@weco/content/views/components/SearchPagesLink/Works';
import { TagType } from '@weco/content/views/components/Tags';

/**
 * Returns the label of every production date on a work, flattened into one
 * array.
 */
export function getProductionDates(work: Work): string[] {
  return work.production
    .map(productionEvent => productionEvent.dates.map(date => date.label))
    .reduce((a, b) => a.concat(b), []);
}

/**
 * Returns work's language id, but only if it has exactly one - better no
 * language than a wrong guess.
 *
 * The catalogue uses three-letter MARC codes (e.g. `eng`, `fre`), but `lang`
 * attributes expect the shortest form (`en`, `fr`), so we canonicalise them.
 */
export function getLanguageId(
  work: Pick<Work, 'languages'>
): string | undefined {
  if (work.languages?.length !== 1) return undefined;

  try {
    return Intl.getCanonicalLocales(work.languages[0].id)[0];
  } catch {
    // Not a valid language tag, so leave it out
    return undefined;
  }
}

type DownloadImage = {
  url: string;
  width?: number;
  height?: number;
};

/**
 * Builds download options for an image url: full size, plus a smaller
 * preset width.
 */
export function getDownloadOptionsFromImageUrl(
  downloadImage: DownloadImage
): DownloadOption[] {
  const smallImageWidth = 760;
  const imageDimensions = {
    fullWidth: downloadImage.width || null,
    fullHeight: downloadImage.height || null,
    smallWidth: smallImageWidth,
    smallHeight:
      downloadImage.width && downloadImage.height
        ? `${Math.round(
            downloadImage.height / (downloadImage.width / smallImageWidth)
          )}`
        : null,
  };
  if (downloadImage.url) {
    return [
      {
        id: convertIiifImageUri(downloadImage.url, 'full'),
        format: 'image/jpeg',
        label: `This image (${
          imageDimensions.fullWidth && imageDimensions.fullHeight
            ? `${imageDimensions.fullWidth}x${imageDimensions.fullHeight} pixels`
            : 'Full size'
        })`,
        width: 'full',
      },
      {
        id: convertIiifImageUri(downloadImage.url, smallImageWidth),
        format: 'image/jpeg',
        label: `This image (${
          imageDimensions.smallHeight
            ? `${imageDimensions.smallWidth}x${imageDimensions.smallHeight} pixels`
            : `${smallImageWidth}px`
        })`,
        width: smallImageWidth,
      },
    ];
  } else {
    return [];
  }
}

type StacksItemStatus = {
  id: string;
  label: string;
  type: 'ItemStatus';
};

/**
 * Items from the catalogue API augmented with data from the stacks API, UI
 * interactions, and values derived from location/status.
 */
export type PhysicalItemAugmented = {
  locations: PhysicalLocation[];
  dueDate?: string;
  status?: StacksItemStatus;
  checked?: boolean;
  requestable?: boolean;
  requested?: boolean;
  requestSucceeded?: boolean;
};

/** Returns work's holdings, or an empty array if it has none. */
export function getHoldings(work: Work): Holding[] {
  return work.holdings || [];
}

/** Filters items down to those with a physical location. */
export function getItemsWithPhysicalLocation(
  items: Item<Location>[]
): PhysicalItem[] {
  return items
    .map(item => {
      if (
        item.locations.some(location => location.type === 'PhysicalLocation')
      ) {
        return item as PhysicalItem;
      }
      return undefined;
    })
    .filter((item?: PhysicalItem): item is PhysicalItem => Boolean(item));
}

/** Returns work's items that have a location of the given locationTypeId. */
export function getItemsByLocationType(
  work: Work,
  locationTypeId: string
): Item<PhysicalLocation | DigitalLocation>[] {
  return (work.items || []).filter(i =>
    i.locations.find(l => l.locationType.id === locationTypeId)
  );
}

/**
 * Returns work's first digital location matching the given locationType, if
 * any.
 */
export function getDigitalLocationOfType(
  work: Pick<Work, 'items'>,
  locationType: string
): DigitalLocation | undefined {
  const [location] = (work.items ?? [])
    .map(item =>
      item.locations.find(location => location.locationType.id === locationType)
    )
    .filter(
      (
        location?: DigitalLocation | PhysicalLocation
      ): location is DigitalLocation => location?.type === 'DigitalLocation'
    );
  return location;
}

/**
 * Returns the status id of the first access condition on digitalLocation
 * that has one.
 */
export function getAccessConditionForDigitalLocation(
  digitalLocation: DigitalLocation
): string | undefined {
  const accessCondition = digitalLocation.accessConditions.find(
    condition => condition.status
  );
  return accessCondition?.status?.id;
}

export type ArchiveLabels = {
  reference: string;
  partOf?: string;
};

/** Whether work is available online. */
export const isAvailableOnline = (work: Work): boolean =>
  (work.availabilities ?? []).some(({ id }) => id === 'online');

/**
 * Returns all ancestors of a work, ordered from the most distant, keeping
 * only partOf items with totalParts (i.e. part of the strict hierarchy).
 */
export function getArchiveAncestorArray(work: Work): RelatedWork[] {
  return [...(work.partOf || []).filter(item => item.totalParts)].reverse();
}

// Formats that can be archives. `b` (Manuscripts) is deliberately absent:
// everything with that format is a manuscript.
const archiveFormatIds = ['h', 'hdig'];

const TEI_MANUSCRIPT_IDENTIFIER_TYPE_ID = 'tei-manuscript-id';

const isTeiManuscript = (work: Pick<Work, 'identifiers'>): boolean =>
  (work.identifiers ?? []).some(
    ({ identifierType }) =>
      identifierType.id === TEI_MANUSCRIPT_IDENTIFIER_TYPE_ID
  );

/**
 * Whether a work is the root of an archive collection we can display a
 * hierarchy for, i.e. an archive (not a manuscript) that has children.
 *
 * Not `archive.category`: that covers only the 16 recognised archive types, so
 * it excludes archives whose collection path prefix isn't one of them (e.g.
 * RAMC), and it isn't an archive/manuscript discriminator anyway.
 *
 * The TEI check is a heuristic, and an imperfect one. A TEI work is always a
 * manuscript, but not all manuscripts come from TEI - ones catalogued in CALM
 * have no TEI identifier and so still come through here as archives. It's the
 * best signal available while the catalogue API doesn't model the distinction,
 * and should give way to a real one when it does.
 */
export function isArchiveCollectionRoot(
  work: Pick<Work, 'collection' | 'workType' | 'identifiers'>
): boolean {
  const isRootWithChildren =
    !!work.collection?.isRoot && (work.collection.root.totalParts ?? 0) > 0;

  const hasArchiveFormat = archiveFormatIds.includes(work.workType?.id ?? '');

  return isRootWithChildren && hasArchiveFormat && !isTeiManuscript(work);
}

/**
 * Builds the archive reference/partOf labels for a work, if it has a
 * reference number.
 */
export const getArchiveLabels = (work: Work): ArchiveLabels | undefined => {
  if (work.referenceNumber) {
    const root = getArchiveAncestorArray(work)[0] || work;
    return {
      reference: work.referenceNumber,
      partOf: root.id !== work.id ? root.title : undefined,
    };
  }
  return undefined;
};

/**
 * If the thing being linked to is identified, links to its concept page,
 * otherwise links to a pre-filtered search.
 */
export const conceptOrSearchLink = ({
  id,
  filterKey,
  filterValue,
}: {
  id?: string;
  filterKey: 'subjects.label' | 'contributors.agent.label' | 'genres.label';
  filterValue: string;
}): LinkProps =>
  id
    ? toConceptLink({ conceptId: id })
    : toSearchWorksLink({ [filterKey]: [filterValue] });

/**
 * Builds display tags for a work's subjects, linking each to its concept
 * page or a pre-filtered search.
 */
export const getSubjectTags = (work: Work): TagType[] =>
  work.subjects.map(s => ({
    textParts: s.id
      ? [s.concepts[0].label].concat(s.concepts.slice(1).map(c => c.label))
      : s.concepts.map(c => c.label),
    linkAttributes: conceptOrSearchLink({
      id: s.id,
      filterKey: 'subjects.label',
      filterValue: s.label,
    }),
  }));

/**
 * Builds display tags for a work's genres. A compound genre has more than
 * one concept; the first is the one that links to a concept page, and the
 * rest describe the genre as it relates to this work. Like subjects, a genre
 * without a concept to link to goes to a pre-filtered search instead.
 */
export const getGenreTags = (work: Work): TagType[] =>
  work.genres.map(genre => {
    const concepts = genre.concepts ?? [];

    return {
      textParts:
        concepts.length > 0 ? concepts.map(c => c.label) : [genre.label],
      linkAttributes: conceptOrSearchLink({
        id: concepts[0]?.id,
        filterKey: 'genres.label',
        filterValue: genre.label,
      }),
    };
  });

/**
 * Builds the label chips shown on a work's search result card (its work
 * type, plus "Online" if available online).
 */
export const getCardLabels = (work: Work): Label[] => {
  const cardLabels = work.workType ? [{ text: work.workType.label }] : [];

  if (isAvailableOnline(work)) {
    return [
      ...cardLabels,
      {
        text: 'Online',
        labelColor: 'neutral.10',
      },
    ];
  } else {
    return cardLabels;
  }
};

/**
 * Puts notes relevant to archives in a consistent order, separating out
 * anything else so it can still be displayed.
 */
export const getOrderedNotes = (
  work: Pick<Work, 'notes' | 'identifiers'>,
  excludeNotes: (Note | undefined)[] = []
): { orderedNotes: Note[]; remainingNotes: Note[] } => {
  const arrangementNote = work.notes.filter(
    note => note.noteType.id === 'arrangement-note'
  );
  const biographicalNote = work.notes.filter(
    note => note.noteType.id === 'biographical-note'
  );
  const relatedMaterial = work.notes.filter(
    note => note.noteType.id === 'related-material'
  );
  // TEI manuscripts keep it with the other history notes, after ownership,
  // as Collections Information asked
  const acquisitionNote = isTeiManuscript(work)
    ? []
    : work.notes.filter(note => note.noteType.id === 'acquisition-note');

  const orderedNotes = [
    ...arrangementNote,
    ...acquisitionNote,
    ...biographicalNote,
    ...relatedMaterial,
  ];

  const excluded = [...orderedNotes, ...excludeNotes];
  const remainingNotes = work.notes.filter(
    note => !excluded.some(n => n === note)
  );

  return { orderedNotes, remainingNotes };
};

/** Strips HTML tags from a string, for display purposes only (e.g. so a
 * shortDescription doesn't show literal tag syntax as plain text). NOT a
 * security sanitizer - the regex can leave fragments behind, but callers
 * only ever render the result as a JSX text node (auto-escaped by React),
 * never via dangerouslySetInnerHTML, so that's not a concern here. Don't
 * reuse this for anything that gets rendered as raw HTML. */
export function stripHtmlTags(text: string): string {
  return text.replace(/<[^>]*>/g, '').trim();
}

/** Whether label is a real, displayable value,
 * i.e. not missing or the API's '-' placeholder for "no label". */
export function hasRealLabel(label?: string): label is string {
  return Boolean(label) && label !== '-';
}

/**
 * Returns label unless it's missing or the API's '-' placeholder for "no
 * label", in which case falls back to titleOverride (defaults to 'unknown title').
 */
export function getFileLabel(
  label?: string,
  titleOverride: string = 'unknown title'
): string {
  return hasRealLabel(label) ? label : titleOverride;
}

export type DigitalLocationInfo = {
  accessCondition: string | undefined;
  license: LicenseData | undefined;
};

/** Builds the access condition and license info for a digital location. */
export function getDigitalLocationInfo(
  digitalLocation: DigitalLocation
): DigitalLocationInfo {
  return {
    accessCondition: getAccessConditionForDigitalLocation(digitalLocation),
    license:
      digitalLocation?.license &&
      getCatalogueLicenseData(digitalLocation.license),
  };
}

/**
 * Returns location's label, if it has one (only PhysicalLocation carries
 * this field).
 */
export function getLocationLabel(
  location: PhysicalLocation | DigitalLocation
): string | undefined {
  if ((location as PhysicalLocation).label) {
    return (location as PhysicalLocation).label;
  }
}

/**
 * Returns location's shelfmark, if it has one (only PhysicalLocation carries
 * this field).
 */
export function getLocationShelfmark(
  location: PhysicalLocation | DigitalLocation
): string | undefined {
  if ((location as PhysicalLocation).shelfmark) {
    return (location as PhysicalLocation).shelfmark;
  }
}

/**
 * Returns a url/linkText pair for location, if it has a url (only
 * DigitalLocation carries this field).
 */
export function getLocationLink(
  location: PhysicalLocation | DigitalLocation
): { url: string; linkText: string } | undefined {
  if ((location as DigitalLocation).url) {
    return {
      url: (location as DigitalLocation).url,
      linkText:
        (location as DigitalLocation)?.linkText ||
        (location as DigitalLocation).url,
    };
  }
}

/** Returns the first PhysicalLocation on item, if any. */
export function getFirstPhysicalLocation(
  item: PhysicalItem
): PhysicalLocation | undefined {
  return item.locations?.find(location => location.type === 'PhysicalLocation');
}

/** Returns the first access condition on location, if any. */
export function getFirstAccessCondition(
  location?: Location
): AccessCondition | undefined {
  return location?.accessConditions?.[0];
}

/**
 * Whether there's IIIF content for the "View" link on a work page to lead
 * to: an iiif-image location (viewable via the IIIF Image API, no manifest
 * needed) or an iiif-presentation location whose manifest actually
 * resolves.
 *
 * The manifest is fetched client-side, so this is optimistic while it's
 * still loading (assumes a manifest exists until proven otherwise) and
 * corrects itself once the fetch settles - guarding against a born-digital
 * work whose manifest 404s from getting a "View" link that leads nowhere.
 */
export function getHasViewableIIIFContent({
  iiifImageLocation,
  iiifPresentationLocation,
  isLoadingManifest,
  transformedManifest,
}: {
  iiifImageLocation?: DigitalLocation;
  iiifPresentationLocation?: DigitalLocation;
  isLoadingManifest: boolean;
  transformedManifest?: TransformedManifest;
}): boolean {
  return (
    !!iiifImageLocation ||
    (isLoadingManifest ? !!iiifPresentationLocation : !!transformedManifest)
  );
}

/**
 * Whether the user can view the work's item: whether an iiif-image or
 * iiif-presentation manifest exists to view (see hasViewableIIIFContent),
 * and whether the access condition and staff-restricted-access override
 * actually permit that user to see it.
 */
export function canViewItem({
  userIsStaffWithRestricted,
  hasViewableIIIFContent,
  accessCondition,
}: {
  userIsStaffWithRestricted: boolean;
  hasViewableIIIFContent: boolean;
  accessCondition?: string;
}): boolean {
  if (
    accessCondition === 'closed' ||
    (accessCondition === 'restricted' && !userIsStaffWithRestricted)
  ) {
    return false;
  }
  return hasViewableIIIFContent;
}

/**
 * Builds the links shown in the internal API debug toolbar for a work
 * (JSON, IIIF manifest, identifiers, Library Data Link Explorer).
 */
export function createApiToolbarWorkLinks(
  work: WorkType,
  apiUrl: string
): ApiToolbarLink[] {
  const apiLink = {
    id: 'json',
    label: 'JSON',
    link: apiUrl,
  };

  const iiifItem = work.items
    ?.reduce((acc, item) => {
      return acc.concat(item.locations);
    }, [] as LocationType[])
    ?.find(location => location.locationType.id.startsWith('iiif'));

  const iiifLink = iiifItem &&
    iiifItem.type === 'DigitalLocation' && {
      id: 'iiif',
      label: 'IIIF',
      link: iiifItem.url.replace('/v2/', '/v3/'),
    };

  const links = [
    apiLink,
    iiifLink,
    ...work.identifiers.map(id => ({
      id: id.value,
      label: id.identifierType.label,
      value: id.value,
    })),
    {
      id: 'library-data-link-explorer',
      label: 'Library Data Link Explorer',
      ariaLabel: 'open matcher graph via the Library Data Link Explorer',
      link: `https://main.d33vyuqnhij7au.amplifyapp.com/?workId=${work.id}`,
    },
  ].filter(Boolean) as ApiToolbarLink[];

  return links;
}
