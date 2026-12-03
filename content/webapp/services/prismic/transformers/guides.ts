import { SiteSection } from '@weco/common/model/site-section';
import { GuidesDocument as RawGuidesDocument } from '@weco/common/prismicio-types';
import { transformTimestamp } from '@weco/common/services/prismic/transformers';
import { links as headerLinks } from '@weco/common/views/components/Header';
import { Guide } from '@weco/content/types/guides';

import { transformFormat, transformGenericFields } from '.';
import { transformOnThisPage } from './pages';

export function transformGuide(document: RawGuidesDocument): Guide {
  const { data } = document;
  const genericFields = transformGenericFields(document);

  const siteSections = headerLinks.map(link => link.siteSection);
  const siteSection = document.tags.find(tag =>
    siteSections.includes(tag as SiteSection)
  ) as SiteSection;

  const promo = genericFields.promo;
  return {
    type: 'guides',
    uid: document.uid,
    format: transformFormat(document),
    ...genericFields,
    onThisPage: data.body ? transformOnThisPage(data.body) : [],
    showOnThisPage: data.showOnThisPage || false,
    promo: promo && promo.image ? promo : undefined,
    datePublished: data.datePublished
      ? transformTimestamp(data.datePublished)
      : undefined,
    siteSection,
  };
}
