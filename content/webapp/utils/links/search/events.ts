import { ParsedUrlQuery } from 'querystring';

import {
  booleanCodec,
  csvCodec,
  decodeQuery,
  encodeQuery,
  FromCodecMap,
  numberCodec,
  stringCodec,
} from '@weco/common/utils/routes';
import { splitValues } from '@weco/content/utils/filters';

export type EventsProps = FromCodecMap<typeof codecMap>;
const codecMap = {
  query: stringCodec,
  page: numberCodec,
  format: csvCodec,
  audience: csvCodec,
  interpretation: csvCodec,
  location: csvCodec,
  isAvailableOnline: booleanCodec,
  timespan: stringCodec,
};
const fromQuery: (params: ParsedUrlQuery) => EventsProps = params => {
  return decodeQuery<EventsProps>(params, codecMap);
};
const toQuery: (props: EventsProps) => ParsedUrlQuery = props => {
  return encodeQuery<EventsProps>(props, codecMap);
};

// We want to exclude exhibitions when we fetch events,
// but we don't want to show the negated value in the UI.
// So we include the !exhibitions format value for the API query
// and have a separate format array for the UI.
export const getEventFormats = ({
  paramsFormat,
  excludeExhibitions = true,
}: {
  paramsFormat: string[];
  excludeExhibitions?: boolean;
}): {
  apiFormat: string[];
  uiFormat: string[];
} => {
  const format = excludeExhibitions
    ? paramsFormat.length > 0
      ? [...paramsFormat, '!exhibitions']
      : ['!exhibitions']
    : paramsFormat;

  const { all, positiveValues } = splitValues(format);
  return { apiFormat: all, uiFormat: positiveValues };
};

export { toQuery, fromQuery };
