import searchQueryParser from 'search-query-parser';

import { parsePageSize } from '@weco/content/services/prismic/fetch/client-side-params';
import {
  MultiContentPrismicDocument,
  StructuredSearchQuery,
} from '@weco/content/services/prismic/types';
import { MultiContent } from '@weco/content/types/multi-content';

import { transformArticle } from './articles';
import { transformBook } from './books';
import { transformCard } from './card';
import { transformEventSeries } from './event-series';
import { transformEventBasic } from './events';
import { transformExhibition } from './exhibitions';
import { transformPage } from './pages';
import { transformSeries } from './series';

// The orderings a search-results query may ask for. A bare field is ascending.
const allowedOrderings = [
  'my.pages.datePublished',
  'my.pages.datePublished desc',
];

export function parseQuery(query: string): StructuredSearchQuery {
  const structuredQuery = searchQueryParser.parse(query, {
    keywords: [
      'types',
      'type',
      'ids',
      'id',
      'tags',
      'tag',
      'pageSize',
      'orderings',
      // content type specific
      'article-series',
    ],
  });
  const parsedFields = structuredQuery as unknown as Record<
    string,
    string | string[] | undefined
  >;
  const arrayedStructuredQuery = Object.keys(parsedFields).reduce<
    Record<string, string[] | undefined>
  >((acc, key) => {
    const value = parsedFields[key];
    if (typeof value === 'string') {
      acc[key] = [value];
    } else {
      acc[key] = value;
    }
    return acc;
  }, {});

  return {
    types: arrayedStructuredQuery.types || [],
    type: arrayedStructuredQuery.type || [],
    ids: arrayedStructuredQuery.ids || [],
    id: arrayedStructuredQuery.id || [],
    tags: arrayedStructuredQuery.tags || [],
    tag: arrayedStructuredQuery.tag || [],
    orderings: (arrayedStructuredQuery.orderings || []).filter(ordering =>
      allowedOrderings.includes(ordering)
    ),
    pageSize: parsePageSize(arrayedStructuredQuery.pageSize?.[0]),
    'article-series': arrayedStructuredQuery['article-series'] || [],
  };
}

export const transformMultiContent = (
  document: MultiContentPrismicDocument
): MultiContent => {
  switch (document.type) {
    case 'pages':
      return transformPage(document);
    case 'event-series':
      return transformEventSeries(document);
    case 'books':
      return transformBook(document);
    case 'events':
      return transformEventBasic(document);
    case 'articles':
    case 'webcomics':
      return transformArticle(document);
    case 'exhibitions':
      return transformExhibition(document);
    case 'series':
      return transformSeries(document);
    case 'card':
      return transformCard(document);
  }
};
