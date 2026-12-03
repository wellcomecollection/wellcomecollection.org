import { ParsedUrlQuery } from 'querystring';

import {
  csvCodec,
  decodeQuery,
  FromCodecMap,
  numberCodec,
  stringCodec,
} from '@weco/common/utils/routes';

export type StoriesProps = FromCodecMap<typeof codecMap>;
const codecMap = {
  query: stringCodec,
  page: numberCodec,
  format: csvCodec,
  'contributors.contributor': csvCodec,
};
const fromQuery: (params: ParsedUrlQuery) => StoriesProps = params => {
  return decodeQuery<StoriesProps>(params, codecMap);
};
export { fromQuery };
