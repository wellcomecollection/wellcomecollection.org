import { ParsedUrlQuery } from 'querystring';

import { LinkProps } from '@weco/common/model/link-props';
import {
  decodeQuery,
  encodeQuery,
  FromCodecMap,
  numberCodec,
  stringCodec,
} from '@weco/common/utils/routes';

const emptyConceptsProps: ConceptsProps = {
  query: '',
  page: 1,
};

const codecMap = {
  query: stringCodec,
  page: numberCodec,
};

export type ConceptsProps = FromCodecMap<typeof codecMap>;

const fromQuery: (params: ParsedUrlQuery) => ConceptsProps = params => {
  return decodeQuery<ConceptsProps>(params, codecMap);
};

const toQuery: (props: ConceptsProps) => ParsedUrlQuery = props => {
  return encodeQuery<ConceptsProps>(props, codecMap);
};

function toSearchConceptsLink(partialProps: Partial<ConceptsProps>): LinkProps {
  const pathname = '/search/concepts';
  const props: ConceptsProps = {
    ...emptyConceptsProps,
    ...partialProps,
  };
  const query = toQuery(props);

  return {
    href: {
      pathname,
      query: { ...query },
    },
  };
}

export { toSearchConceptsLink, fromQuery };
