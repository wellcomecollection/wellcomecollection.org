import { ChoiceBody, ContentResource } from '@iiif/presentation-3';
import { screen } from '@testing-library/react';

import { renderWithContext } from '@weco/content/test/fixtures/iiif/render';

import Transcript from './IIIFItem.Transcript';
import { getPdfTranscripts } from './IIIFItem.Transcript.helpers';

const pdfTranscript = {
  id: 'https://iiif.wellcomecollection.org/file/b31529239_0001.pdf',
  type: 'Text',
  format: 'application/pdf',
} as ContentResource;

const captions = {
  id: 'https://example.com/captions.vtt',
  type: 'Text',
  format: 'text/vtt',
} as ContentResource;

const choice = (items: ContentResource[]) =>
  ({ type: 'Choice', items }) as ChoiceBody;

describe('getPdfTranscripts', () => {
  it('ignores non-PDFs and empty choices', () => {
    expect(getPdfTranscripts([captions, choice([])])).toEqual([]);
  });

  it('finds a PDF in any alternative of a choice', () => {
    expect(getPdfTranscripts([choice([captions, pdfTranscript])])).toEqual([
      pdfTranscript,
    ]);
  });
});

describe('Transcript', () => {
  it('links to a PDF transcript', () => {
    renderWithContext(
      <Transcript transcripts={getPdfTranscripts([pdfTranscript, captions])} />
    );

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName('Download transcript (PDF)');
    expect(links[0]).toHaveAttribute('href', pdfTranscript.id);
    expect(links[0]).toHaveAttribute('data-gtm-trigger', 'download_transcript');
    expect(links[0]).toHaveAttribute('data-gtm-mime-type', 'application/pdf');
  });
});
