import {
  ChoiceBody,
  ContentResource,
  EmbeddedResource,
  ExternalWebResource,
} from '@iiif/presentation-3';

type TranscriptResource = (EmbeddedResource | ExternalWebResource) & {
  id: string;
};

export function getPdfTranscripts(
  supplementing: (ContentResource | ChoiceBody)[]
): TranscriptResource[] {
  return supplementing
    .map(
      item =>
        (item.type === 'Choice' ? item.items[0] : item) as
          EmbeddedResource | ExternalWebResource
    )
    .filter(
      (item): item is TranscriptResource =>
        typeof item !== 'string' &&
        !!item.id &&
        item.format === 'application/pdf'
    );
}
