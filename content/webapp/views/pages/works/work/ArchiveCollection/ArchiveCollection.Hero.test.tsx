import { screen } from '@testing-library/react';

import { renderWithTheme } from '@weco/common/test/fixtures/test-helpers';
import { workFixture } from '@weco/content/test/fixtures/catalogueApi/work';

import ArchiveCollectionHero from './ArchiveCollection.Hero';

describe('ArchiveCollectionHero', () => {
  it('shows the Access field when there are counts, including when both are 0', () => {
    renderWithTheme(
      <ArchiveCollectionHero
        work={workFixture}
        accessCounts={{ onlineCount: 0, requestableCount: 0, rowCount: 1 }}
      />
    );

    expect(screen.getByText('Access:')).toBeInTheDocument();
    expect(screen.getByText('0 items available online')).toBeInTheDocument();
  });

  it('leaves the Access field out when the counts could not be fetched', () => {
    renderWithTheme(<ArchiveCollectionHero work={workFixture} />);

    expect(screen.queryByText('Access:')).not.toBeInTheDocument();
  });
});
