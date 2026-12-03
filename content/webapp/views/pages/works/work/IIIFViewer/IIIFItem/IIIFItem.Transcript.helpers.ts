import {
  ChoiceBody,
  ContentResource,
  EmbeddedResource,
  ExternalWebResource,
} from '@iiif/presentation-3';

import { isChoiceBody } from '@weco/content/utils/iiif/v3';

export type TranscriptResource = (EmbeddedResource | ExternalWebResource) & {
  id: string;
};

export function getPdfTranscripts(
  supplementing: (ContentResource | ChoiceBody)[]
): TranscriptResource[] {
  return supplementing
    .flatMap(item => (isChoiceBody(item) ? item.items : [item]))
    .filter(
      (item): item is TranscriptResource =>
        typeof item !== 'string' &&
        'format' in item &&
        !!item.id &&
        item.format === 'application/pdf'
    );
}
