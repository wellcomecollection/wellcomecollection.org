import { ReactNode, useState } from 'react';
import styled from 'styled-components';

import { useAppContext } from '@weco/common/contexts/AppContext';
import {
  ContaineredLayout,
  gridSize8,
} from '@weco/common/views/components/Layout';
import { Container } from '@weco/common/views/components/styled/Container';
import Space from '@weco/common/views/components/styled/Space';
import { Work as WorkType } from '@weco/content/services/wellcome/catalogue/types';
import {
  ArchiveCategoryWorkCard,
  ArchiveCollectionAccessCounts,
} from '@weco/content/services/wellcome/catalogue/works';
import SearchResults from '@weco/content/views/components/SearchResults';
import Tabs from '@weco/content/views/components/Tabs';
import type { Props as WorkPageProps } from '@weco/content/views/pages/works/work';

import ArchiveCollectionAbout from './ArchiveCollection.About';
import ArchiveCollectionContents from './ArchiveCollection.Contents';
import ArchiveCollectionHero from './ArchiveCollection.Hero';
import ArchiveCollectionRelatedArchives from './ArchiveCollection.RelatedArchives';

const GuidanceSection = styled(Space).attrs({
  $v: { size: 'xl', properties: ['padding-top', 'padding-bottom'] },
})`
  background-color: ${props => props.theme.color('warmNeutral.300')};
`;

const ArchiveCollectionLayout = ({
  work,
  archiveCategorySlug,
  accessCounts,
  guidanceItems,
  relatedArchives,
}: {
  work: WorkType;
  archiveCategorySlug?: string;
  accessCounts?: ArchiveCollectionAccessCounts;
  guidanceItems?: WorkPageProps['guidanceItems'];
  relatedArchives: ArchiveCategoryWorkCard[];
}) => {
  const { isEnhanced } = useAppContext();
  const [selectedTab, setSelectedTab] = useState('about');

  const tabsItems = [
    {
      id: 'about',
      text: 'About this archive collection',
    },
    {
      id: 'contents',
      text: 'Collection contents',
    },
    ...(relatedArchives.length > 0
      ? [{ id: 'related', text: 'Related archives' }]
      : []),
  ];

  const tabPanels: Record<string, ReactNode> = {
    about: (
      <ArchiveCollectionAbout
        work={work}
        archiveCategorySlug={archiveCategorySlug}
      />
    ),
    contents: (
      <ArchiveCollectionContents
        work={work}
        rowCount={accessCounts?.rowCount}
        isActive={selectedTab === 'contents'}
      />
    ),
    related: (
      <ArchiveCollectionRelatedArchives relatedArchives={relatedArchives} />
    ),
  };

  return (
    <>
      <ArchiveCollectionHero work={work} accessCounts={accessCounts} />

      <Container>
        <Space $v={{ size: 'xl', properties: ['margin-bottom'] }}>
          <Space
            $v={{ size: 'md', properties: ['margin-top', 'margin-bottom'] }}
          >
            <Tabs
              tabBehaviour="switch"
              items={tabsItems}
              selectedTab={selectedTab}
              setSelectedTab={setSelectedTab}
              label="Archive Collection Tabs"
              restartsScrollTracking
            />
          </Space>

          {tabsItems.map(tab => (
            <div
              key={tab.id}
              role="tabpanel"
              id={`tabpanel-${tab.id}`}
              aria-labelledby={`tab-${tab.id}`}
              hidden={isEnhanced && selectedTab !== tab.id}
            >
              {tabPanels[tab.id]}
            </div>
          ))}
        </Space>
      </Container>

      {guidanceItems && guidanceItems.length > 0 && (
        <GuidanceSection>
          <ContaineredLayout gridSizes={gridSize8(false)}>
            <SearchResults
              variant="default"
              title="Using our archives"
              items={guidanceItems}
            />
          </ContaineredLayout>
        </GuidanceSection>
      )}
    </>
  );
};

export default ArchiveCollectionLayout;
