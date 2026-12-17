import NextLink from 'next/link';
import styled from 'styled-components';

import { useKiosk } from '@weco/common/contexts/KioskContext';
import { useUserContext } from '@weco/common/contexts/UserContext';
import { bornDigitalMessage } from '@weco/common/data/microcopy';
import { eye } from '@weco/common/icons';
import { DigitalLocation } from '@weco/common/model/catalogue';
import { LinkProps } from '@weco/common/model/link-props';
import { typography } from '@weco/common/utils/classnames';
import Button from '@weco/common/views/components/Buttons';
import ConditionalWrapper from '@weco/common/views/components/ConditionalWrapper';
import Layout, { gridSize12 } from '@weco/common/views/components/Layout';
import Space from '@weco/common/views/components/styled/Space';
import { Note, Work } from '@weco/content/services/wellcome/catalogue/types';
import {
  DownloadOption,
  ItemsStatus,
  TransformedCanvas,
  TransformedManifest,
} from '@weco/content/types/manifest';
import { getFileTypeLabel } from '@weco/content/utils/iiif/v3';
import { DigitalLocationInfo } from '@weco/content/utils/works';
import Download from '@weco/content/views/components/Download';
import RestrictedItemMessage from '@weco/content/views/pages/works/work/work.RestrictedItemMessage';

import WorkDetailsLicence from './WorkDetails.Licence';
import WorkDetailsSection from './WorkDetails.Section';

const RestrictedMessage = styled(Space).attrs({
  $v: { size: 'md', properties: ['padding-top', 'padding-bottom'] },
  $h: { size: 'md', properties: ['padding-left', 'padding-right'] },
  className: typography('body', 'md', 'regular'),
})`
  position: relative;
  border-radius: 3px;
  border: 1px solid ${props => props.theme.color('neutral.70')};
  background-color: ${props => props.theme.color('white')};

  &::after {
    position: absolute;
    content: '';
    bottom: -4px;
    left: -1px;
    height: 8px;
    width: calc(100% + 2px);
    border-radius: 3px;
    background-color: ${props => props.theme.color('neutral.70')};
    z-index: -1;
  }
`;

const MessageBox = styled(Space).attrs({
  className: typography('body', 'md', 'regular'),
  $v: { size: 'md', properties: ['padding-top', 'padding-bottom'] },
  $h: { size: 'md', properties: ['padding-left', 'padding-right'] },
})`
  background-color: ${props => props.theme.color('warmNeutral.300')};

  h2 {
    margin: 0;
  }

  p:last-child {
    margin: 0;
  }
`;

type Props = {
  work: Work;
  itemUrl: LinkProps;
  downloadOptions: DownloadOption[];
  digitalLocation?: DigitalLocation;
  digitalLocationInfo?: DigitalLocationInfo;
  locationOfWork?: Note;
  transformedManifest?: TransformedManifest;
};

type ItemPageLinkProps = {
  work: Work;
  itemUrl: LinkProps;
  downloadOptions: DownloadOption[];
  collectionManifestsCount?: number;
  canvasCount?: number;
  canvases?: TransformedCanvas[];
  digitalLocationInfo?: DigitalLocationInfo;
  itemsStatus?: ItemsStatus;
};
const ItemPageLink = ({
  work,
  itemUrl,
  downloadOptions,
  collectionManifestsCount,
  canvasCount,
  canvases,
  digitalLocationInfo,
  itemsStatus,
}: ItemPageLinkProps) => {
  const { userIsStaffWithRestricted } = useUserContext();

  const hasNonStandardItems =
    itemsStatus !== undefined && itemsStatus !== 'allStandard';

  const isDownloadable =
    digitalLocationInfo?.accessCondition !== 'open-with-advisory' &&
    downloadOptions.length > 0;

  const canDownload =
    isDownloadable &&
    !hasNonStandardItems &&
    (digitalLocationInfo?.accessCondition !== 'restricted' ||
      userIsStaffWithRestricted);

  const isWorkVisibleWithPermission =
    digitalLocationInfo?.accessCondition === 'restricted' &&
    userIsStaffWithRestricted;

  const { isKiosk } = useKiosk();
  return (
    <>
      {work.thumbnail && (
        <Space $v={{ size: 'xs', properties: ['margin-bottom'] }}>
          <ConditionalWrapper
            condition={Boolean(itemUrl)}
            wrapper={children =>
              itemUrl && (
                <NextLink
                  href={itemUrl.href}
                  style={{ display: 'inline-block' }}
                >
                  {children}
                </NextLink>
              )
            }
          >
            <img
              style={{ width: 'auto', height: 'auto', display: 'block' }}
              alt={`view ${work.title}`}
              src={work.thumbnail.url}
            />
          </ConditionalWrapper>
        </Space>
      )}
      <ConditionalWrapper
        condition={isWorkVisibleWithPermission}
        wrapper={children => (
          <Layout gridSizes={gridSize12()}>
            <RestrictedMessage>
              <RestrictedItemMessage headingLevel={3} plural>
                {children}
              </RestrictedItemMessage>
            </RestrictedMessage>
          </Layout>
        )}
      >
        {((collectionManifestsCount && collectionManifestsCount > 0) ||
          (canvasCount && canvasCount > 0)) && (
          <ConditionalWrapper
            condition={isWorkVisibleWithPermission}
            wrapper={children => (
              <Space $v={{ size: 'md', properties: ['margin-bottom'] }}>
                {children}
              </Space>
            )}
          >
            <p
              className={typography('caption', 'md', 'regular')}
              style={{ marginBottom: 0 }}
            >
              Contains:{' '}
              {(collectionManifestsCount && collectionManifestsCount > 0) ||
              canvasCount
                ? getFileTypeLabel(
                    collectionManifestsCount,
                    canvasCount || 0,
                    hasNonStandardItems,
                    canvases
                  )
                : null}
            </p>
          </ConditionalWrapper>
        )}

        {(itemUrl || canDownload) && (
          <Space
            $v={{ size: 'xs', properties: ['margin-top'] }}
            style={{ display: 'flex' }}
          >
            {itemUrl && (
              <Space
                as="span"
                $h={{ size: 'sm', properties: ['margin-right'] }}
              >
                <Button
                  variant="ButtonSolidLink"
                  hierarchy="primary"
                  icon={eye}
                  text="View"
                  link={itemUrl}
                />
              </Space>
            )}
            {canDownload && !isKiosk && (
              <Download
                ariaControlsId="itemDownloads"
                downloadOptions={downloadOptions}
              />
            )}
          </Space>
        )}
      </ConditionalWrapper>
    </>
  );
};

const WorkDetailsAvailableOnline = ({
  work,
  downloadOptions,
  itemUrl,
  digitalLocationInfo,
  digitalLocation,
  locationOfWork,
  transformedManifest,
}: Props) => {
  const { collectionManifestsCount, canvasCount, itemsStatus, canvases } = {
    ...transformedManifest,
  };
  const hasNonStandardItems =
    itemsStatus !== undefined && itemsStatus !== 'allStandard';

  return (
    <WorkDetailsSection headingText="Available online">
      {hasNonStandardItems && (
        <Space $v={{ size: 'xl', properties: ['margin-bottom'] }}>
          <MessageBox>{bornDigitalMessage}</MessageBox>
        </Space>
      )}
      <ItemPageLink
        work={work}
        itemUrl={itemUrl}
        canvases={canvases}
        collectionManifestsCount={collectionManifestsCount}
        canvasCount={canvasCount}
        downloadOptions={downloadOptions}
        digitalLocationInfo={digitalLocationInfo}
        itemsStatus={itemsStatus}
      />

      {digitalLocationInfo?.license && (
        <WorkDetailsLicence
          digitalLocationLicense={digitalLocationInfo.license}
          accessConditionsTerms={digitalLocation?.accessConditions[0]?.terms}
          credit={digitalLocation?.credit}
          locationOfWork={locationOfWork}
          workId={work.id}
          workTitle={work.title}
        />
      )}
    </WorkDetailsSection>
  );
};

export default WorkDetailsAvailableOnline;
