import { ContentResource } from '@iiif/presentation-3';
import { screen } from '@testing-library/react';

import { renderWithContext } from '@weco/content/test/fixtures/iiif/render';

import Transcript from './IIIFItem.Transcript';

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

describe('Transcript', () => {
  it('renders nothing when there are no PDFs', () => {
    renderWithContext(<Transcript supplementing={[captions]} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('links to a PDF transcript', () => {
    renderWithContext(<Transcript supplementing={[pdfTranscript, captions]} />);

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName('Download transcript (PDF)');
    expect(links[0]).toHaveAttribute('href', pdfTranscript.id);
    expect(links[0]).toHaveAttribute('data-gtm-trigger', 'download_transcript');
    expect(links[0]).toHaveAttribute('data-gtm-mime-type', 'application/pdf');
  });
});
