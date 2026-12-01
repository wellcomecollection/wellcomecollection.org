import { ChoiceBody, ContentResource } from '@iiif/presentation-3';
import { FunctionComponent } from 'react';
import styled, { css } from 'styled-components';

import DownloadLink from '@weco/common/views/components/DownloadLink';

import { getPdfTranscripts } from './IIIFItem.Transcript.helpers';

const TranscriptWrapper = styled.div<{ $hasDivider: boolean }>`
  margin-top: ${props =>
    props.theme.spacingUnits[props.$hasDivider ? '200' : '400']};

  ${props =>
    props.$hasDivider &&
    css`
      padding-top: ${props.theme.spacingUnits['200']};
      border-top: 1px solid ${props.theme.color('neutral.50')};
    `}

  ${props => props.theme.media('sm')`
    text-align: right;
  `}
`;

type Props = {
  supplementing: (ContentResource | ChoiceBody)[];
  hasDivider?: boolean;
};

const Transcript: FunctionComponent<Props> = ({
  supplementing,
  hasDivider = false,
}) => {
  const transcripts = getPdfTranscripts(supplementing);

  if (transcripts.length === 0) return null;

  return (
    <TranscriptWrapper $hasDivider={hasDivider}>
      {transcripts.map(transcript => (
        <div key={transcript.id}>
          <DownloadLink
            href={transcript.id}
            linkText="Download transcript"
            format={transcript.format}
            dataGtmProps={{ trigger: 'download_transcript' }}
            isDark
          />
        </div>
      ))}
    </TranscriptWrapper>
  );
};

export default Transcript;
