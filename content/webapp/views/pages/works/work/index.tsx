import { NextPage } from 'next';
import styled from 'styled-components';

import { useKiosk } from '@weco/common/contexts/KioskContext';
import { useUserContext } from '@weco/common/contexts/UserContext';
import { DigitalLocation } from '@weco/common/model/catalogue';
import { iiifImageTemplate } from '@weco/common/utils/convert-image-uri';
import ConditionalWrapper from '@weco/common/views/components/ConditionalWrapper';
import Divider from '@weco/common/views/components/Divider';
import SearchForm from '@weco/common/views/components/SearchForm';
import { Container } from '@weco/common/views/components/styled/Container';
import Space from '@weco/common/views/components/styled/Space';
import IsArchiveContext from '@weco/content/contexts/IsArchiveContext';
import useManifest from '@weco/content/hooks/useManifest';
import {
  toWorkBasic,
  Work as WorkType,
} from '@weco/content/services/wellcome/catalogue/types';
import {
  ArchiveCategoryWorkCard,
  ArchiveCollectionAccessCounts,
} from '@weco/content/services/wellcome/catalogue/works';
import { Guide } from '@weco/content/types/guides';
import { Page } from '@weco/content/types/pages';
import { workLd } from '@weco/content/utils/json-ld';
import { removeDisplayMarkupTags } from '@weco/content/utils/string';
import {
  canViewItem,
  createApiToolbarWorkLinks,
  getArchiveAncestorArray,
  getDigitalLocationInfo,
  getDigitalLocationOfType,
  getHasViewableIIIFContent,
  isArchiveCollectionRoot,
} from '@weco/content/utils/works';
import BackToResults from '@weco/content/views/components/BackToResults';
import CataloguePageLayout from '@weco/content/views/layouts/CataloguePageLayout';

import ArchiveCollectionLayout from './ArchiveCollection';
import ArchiveTree from './ArchiveTree';
import RelatedWorks, { hasAtLeastOneSubject } from './RelatedWorks';
import ArchiveBreadcrumb from './work.ArchiveBreadcrumb';
import WorkHeader from './work.Header';
import StoriesOnWorks from './work.StoriesOnWorks';
import WorkDetails from './WorkDetails';

const ArchiveDetailsContainer = styled.div`
  display: block;
  ${props => props.theme.media('sm')`
    display: flex;
  `}
`;

const WorkDetailsWrapper = styled(Space).attrs({
  $v: { size: 'xl', properties: ['padding-top'] },
})`
  flex: 1;
  min-width: 0; /* prevent item overflowing its container */
`;

export type Props = {
  work: WorkType;
  apiUrl: string;
  // Only set when the work's archive category has a page to link to
  archiveCategorySlug?: string;
  // Only set on an archive collection root
  archiveAccessCounts?: ArchiveCollectionAccessCounts;
  // Only set for archive collection roots
  guidanceItems?: (Guide | Page)[];
  // Only fetched for archive collection roots
  relatedArchives: ArchiveCategoryWorkCard[];
};

const WorkPage: NextPage<Props> = ({
  work,
  apiUrl,
  archiveCategorySlug,
  archiveAccessCounts,
  guidanceItems,
  relatedArchives,
}) => {
  const { isKiosk, isLibraryEntranceKiosk } = useKiosk();
  const { userIsStaffWithRestricted } = useUserContext();
  const isArchive = !!(
    work.parts.length || getArchiveAncestorArray(work).length > 0
  );
  const displayCollectionRoot = isArchiveCollectionRoot(work);

  const iiifImageLocation = getDigitalLocationOfType(work, 'iiif-image');
  const iiifPresentationLocation = getDigitalLocationOfType(
    work,
    'iiif-presentation'
  );

  // Determine digital location. If the work has a iiif-presentation location and a iiif-image location
  // we use the former
  const digitalLocation: DigitalLocation | undefined =
    iiifPresentationLocation || iiifImageLocation;
  const digitalLocationInfo =
    digitalLocation && getDigitalLocationInfo(digitalLocation);

  // The manifest is only needed for item/volume counts, download options and
  // born-digital status, so fetch it client side rather than blocking SSR.
  // Only an iiif-presentation location has a manifest to fetch; an iiif-image
  // location points at the IIIF Image API instead.
  const { transformedManifest, isLoading: isLoadingManifest } = useManifest(
    iiifPresentationLocation,
    work.workType?.id
  );
  const { collectionManifestsCount } = {
    ...transformedManifest,
  };

  const shouldShowItemLink = canViewItem({
    userIsStaffWithRestricted,
    hasViewableIIIFContent: getHasViewableIIIFContent({
      iiifImageLocation,
      iiifPresentationLocation,
      isLoadingManifest,
      transformedManifest,
    }),
    accessCondition: digitalLocationInfo?.accessCondition,
  });

  const imageUrl =
    iiifImageLocation && iiifImageLocation.url
      ? iiifImageTemplate(iiifImageLocation.url)({ size: `800,` })
      : undefined;

  const title = removeDisplayMarkupTags(work.title);

  const image = imageUrl
    ? {
        contentUrl: imageUrl,
        alt: title,
        width: 0,
        height: 0,
        crops: {},
      }
    : undefined;

  return (
    <IsArchiveContext.Provider value={isArchive}>
      <CataloguePageLayout
        title={title}
        description={work.description || title}
        url={{ pathname: `/works/${work.id}` }}
        openGraphType="website"
        jsonLd={workLd(work)}
        siteSection="collections"
        image={image}
        apiToolbarLinks={createApiToolbarWorkLinks(work, apiUrl)}
        hideNewsletterPromo
      >
        {(!isKiosk || isLibraryEntranceKiosk) && (
          <Container>
            <Space $v={{ size: 'md', properties: ['padding-top'] }}>
              <SearchForm searchCategory="works" location="page" />
            </Space>

            <Space
              $v={{ size: 'xs', properties: ['padding-top', 'padding-bottom'] }}
            >
              <BackToResults />
            </Space>
          </Container>
        )}

        <ConditionalWrapper
          condition={isKiosk && !isLibraryEntranceKiosk}
          wrapper={children => (
            <Space $v={{ size: 'md', properties: ['padding-top'] }}>
              {children}
            </Space>
          )}
        >
          <>
            {isArchive ? (
              displayCollectionRoot ? (
                <ArchiveCollectionLayout
                  key={work.id}
                  work={work}
                  archiveCategorySlug={archiveCategorySlug}
                  accessCounts={archiveAccessCounts}
                  guidanceItems={guidanceItems}
                  relatedArchives={relatedArchives}
                />
              ) : (
                <>
                  <Container>
                    <Space
                      $v={{
                        size: 'xs',
                        properties: ['padding-top', 'padding-bottom'],
                      }}
                    >
                      <ArchiveBreadcrumb work={work} />
                    </Space>
                  </Container>
                  <Container>
                    <WorkHeader
                      work={toWorkBasic(work)}
                      collectionManifestsCount={
                        shouldShowItemLink
                          ? collectionManifestsCount
                          : undefined
                      }
                    />
                  </Container>

                  <Container>
                    <Divider />
                    <ArchiveDetailsContainer>
                      <ArchiveTree work={work} />
                      <WorkDetailsWrapper>
                        <WorkDetails
                          work={work}
                          shouldShowItemLink={shouldShowItemLink}
                          iiifImageLocation={iiifImageLocation}
                          digitalLocation={digitalLocation}
                          digitalLocationInfo={digitalLocationInfo}
                          transformedManifest={transformedManifest}
                        />
                      </WorkDetailsWrapper>
                    </ArchiveDetailsContainer>
                  </Container>
                </>
              )
            ) : (
              <>
                <Container>
                  <WorkHeader
                    work={toWorkBasic(work)}
                    collectionManifestsCount={
                      shouldShowItemLink ? collectionManifestsCount : undefined
                    }
                  />
                </Container>
                <WorkDetails
                  work={work}
                  shouldShowItemLink={shouldShowItemLink}
                  iiifImageLocation={iiifImageLocation}
                  digitalLocation={digitalLocation}
                  digitalLocationInfo={digitalLocationInfo}
                  transformedManifest={transformedManifest}
                />
              </>
            )}
          </>
        </ConditionalWrapper>

        {!displayCollectionRoot && (
          <>
            <StoriesOnWorks
              workId={work.id}
              showDivider={hasAtLeastOneSubject(work.subjects)}
            />

            {/* If the work has no subjects, it's not worth adding this component */}
            {hasAtLeastOneSubject(work.subjects) && (
              <RelatedWorks
                workId={work.id}
                subjects={work.subjects}
                typesTechniques={work.genres}
                date={work.production[0]?.dates[0]?.label}
              />
            )}
          </>
        )}
      </CataloguePageLayout>
    </IsArchiveContext.Provider>
  );
};

export default WorkPage;
