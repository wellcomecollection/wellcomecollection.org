import { FunctionComponent } from 'react';

import { Grid, GridCell } from '@weco/common/views/components/styled/Grid';
import type { ArchiveCategoryWorkCard } from '@weco/content/services/wellcome/catalogue/works';
import ArchiveCard from '@weco/content/views/components/ArchiveCard';

const ArchiveCollectionRelatedArchives: FunctionComponent<{
  relatedArchives: ArchiveCategoryWorkCard[];
}> = ({ relatedArchives }) => (
  <Grid>
    {relatedArchives.map((archive, index) => (
      <GridCell
        key={archive.id}
        $sizeMap={{ s: [12], m: [6], l: [3], xl: [3] }}
      >
        <ArchiveCard
          {...archive}
          dataGtmProps={{
            trigger: 'related_archive_card',
            id: archive.id,
            'position-in-list': `${index + 1}`,
          }}
        />
      </GridCell>
    ))}
  </Grid>
);

export default ArchiveCollectionRelatedArchives;
