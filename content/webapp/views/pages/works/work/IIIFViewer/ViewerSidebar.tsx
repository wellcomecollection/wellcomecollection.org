import NextLink from 'next/link';
import {
  FunctionComponent,
  PropsWithChildren,
  useEffect,
  useState,
} from 'react';
import styled from 'styled-components';

import { useAppContext } from '@weco/common/contexts/AppContext';
import { useKiosk } from '@weco/common/contexts/KioskContext';
import { useSearchContext } from '@weco/common/contexts/SearchContext';
import { useUserContext } from '@weco/common/contexts/UserContext';
import { arrow, chevron } from '@weco/common/icons';
import { DigitalLocation } from '@weco/common/model/catalogue';
import { classNames, typography } from '@weco/common/utils/classnames';
import { DataGtmProps, dataGtmPropsToAttributes } from '@weco/common/utils/gtm';
import { getCatalogueLicenseData } from '@weco/common/utils/licenses';
import { OptionalToUndefined } from '@weco/common/utils/utility-types';
import Icon from '@weco/common/views/components/Icon';
import Space from '@weco/common/views/components/styled/Space';
import { useItemViewerContext } from '@weco/content/contexts/ItemViewerContext';
import { getMultiVolumeLabel } from '@weco/content/utils/iiif/v3';
import { removeTrailingFullStop, toHtmlId } from '@weco/content/utils/string';
import { getDigitalLocationInfo } from '@weco/content/utils/works';
import LinkLabels from '@weco/content/views/components/LinkLabels';
import WorkLink from '@weco/content/views/components/WorkLink';
import WorkTitle from '@weco/content/views/components/WorkTitle';
import NestedList from '@weco/content/views/pages/works/work/NestedList';
import BackToResults from '@weco/content/views/pages/works/work/work.BackToResults';
import DownloadItemRenderer from '@weco/content/views/pages/works/work/work.DownloadItemRenderer';
import RestrictedItemMessage from '@weco/content/views/pages/works/work/work.RestrictedItemMessage';
import WorksTree from '@weco/content/views/pages/works/work/WorkDetails/WorkDetails.Tree';

import IIIFSearchWithin from './IIIFSearchWithin';
import MultipleManifestList from './MultipleManifestList';
import ViewerStructures from './ViewerStructures';

const RestrictedMessage = styled(Space).attrs({
  $h: {
    size: 'sm',
    properties: [
      'margin-left',
      'margin-right',
      'padding-left',
      'padding-right',
    ],
  },
  $v: { size: 'sm', properties: ['padding-top', 'padding-bottom'] },
})`
  background: ${props => props.theme.color('neutral.200')};
  color: ${props => props.theme.color('black')};
  border-radius: 3px;
  border-left: 5px solid #1672f3;
`;

const Inner = styled(Space).attrs({
  $h: { size: 'sm', properties: ['padding-left', 'padding-right'] },
  $v: { size: 'sm', properties: ['padding-top', 'padding-bottom'] },
})`
  h1 {
    display: -webkit-box;
    text-overflow: ellipsis;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 10;
    overflow: hidden;
  }
`;

const AccordionInner = styled(Space).attrs({
  className: typography('body', 'md', 'strong'),
  $v: { size: 'xs', properties: ['padding-top', 'padding-bottom'] },
})`
  button {
    width: 100%;
    font-family: inherit;
    color: inherit;
    font-size: inherit;

    span {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
  }

  p {
    margin-bottom: 0.5em;
  }
`;

const Item = styled.div`
  border-bottom: 1px solid ${props => props.theme.color('neutral.600')};

  &:first-child {
    border-top: 1px solid ${props => props.theme.color('neutral.600')};
  }
`;

const AccordionButton = styled.button`
  padding: 0;

  h2 {
    margin-bottom: 0;
  }
`;

type AccordionItemProps = PropsWithChildren<{
  title: string;
  dataGtmProps: DataGtmProps;
  testId?: string;
  defaultOpen?: boolean;
}>;

const AccordionItem = ({
  title,
  dataGtmProps,
  children,
  testId,
  defaultOpen = false,
}: AccordionItemProps) => {
  const { isEnhanced } = useAppContext();
  const [isActive, setIsActive] = useState(isEnhanced ? defaultOpen : true);

  useEffect(() => {
    setIsActive(defaultOpen);
  }, [defaultOpen]);

  return (
    <Item data-testid={testId}>
      <AccordionInner
        onClick={() => setIsActive(!isActive)}
        {...dataGtmPropsToAttributes(dataGtmProps)}
      >
        <AccordionButton
          aria-expanded={isActive ? 'true' : 'false'}
          aria-controls={toHtmlId(title)}
        >
          <span>
            <h2 className={typography('body', 'md', 'strong')}>{title}</h2>
            <Icon
              icon={chevron}
              iconColor="white"
              rotate={isActive ? undefined : 270}
            />
          </span>
        </AccordionButton>
      </AccordionInner>
      <AccordionInner
        id={toHtmlId(title)}
        className={classNames({
          'is-hidden': !isActive,
        })}
      >
        {children}
      </AccordionInner>
    </Item>
  );
};

type ViewerSidebarProps = OptionalToUndefined<{
  iiifImageLocation?: DigitalLocation;
  iiifPresentationLocation?: DigitalLocation;
}>;

const ViewerSidebar: FunctionComponent<ViewerSidebarProps> = ({
  iiifImageLocation,
  iiifPresentationLocation,
}) => {
  const {
    work,
    transformedManifest,
    parentManifest,
    hasOnlyRenderableImages,
    query,
    setIsMobileSidebarActive,
    tree,
    setTree,
    canvasIndexById,
  } = useItemViewerContext();
  const { userIsStaffWithRestricted } = useUserContext();
  const { link: searchLink } = useSearchContext();
  const { isKiosk, isLibraryEntranceKiosk } = useKiosk();
  const showBackToImageResults =
    searchLink.href.pathname === '/search/images' &&
    (!isKiosk || isLibraryEntranceKiosk);

  const [tabbableId, setTabbableId] = useState<string>();

  const matchingCanvas = parentManifest?.canvases.find(
    parentCanvas => parentCanvas.id === transformedManifest?.id
  );

  const manifestLabel =
    matchingCanvas?.label &&
    getMultiVolumeLabel(matchingCanvas.label, work?.title || '');

  const { structures, searchService } = { ...transformedManifest };
  const hasStructures = Boolean(structures && structures.length > 0);

  const digitalLocation: DigitalLocation | undefined =
    iiifPresentationLocation || iiifImageLocation;

  const license =
    digitalLocation?.license &&
    getCatalogueLicenseData(digitalLocation.license);

  const locationOfWork = work.notes.find(
    note => note.noteType.id === 'location-of-original'
  );

  const digitalLocationInfo =
    digitalLocation && getDigitalLocationInfo(digitalLocation);

  const isWorkVisibleWithPermission =
    digitalLocationInfo?.accessCondition === 'restricted' &&
    userIsStaffWithRestricted;

  // this check for `behavior === 'multi-part'` is repeated in items.tsx to
  // avoid sending unnecessary data about parent manifests that we're not
  // going to render. If you change the display condition here, you'll
  // likely want to update it there also.
  const isMultiPartWork = Boolean(
    parentManifest && parentManifest.behavior?.[0] === 'multi-part'
  );

  useEffect(() => {
    const elementToFocus = tabbableId && document.getElementById(tabbableId);
    if (elementToFocus) {
      elementToFocus.focus();
    }
  }, [tree, tabbableId]);

  return (
    <>
      {isWorkVisibleWithPermission && (
        <RestrictedMessage>
          <RestrictedItemMessage plural />
        </RestrictedMessage>
      )}

      <Inner className={typography('body', 'md', 'strong')}>
        {showBackToImageResults && (
          <Space $v={{ size: 'sm', properties: ['margin-bottom'] }}>
            <BackToResults />
          </Space>
        )}

        {manifestLabel && (
          <span
            data-testid="multi-volume-label"
            className={typography('body', 'md', 'regular')}
          >
            {manifestLabel}
          </span>
        )}

        <h1>
          <WorkTitle title={work.title} />
        </h1>

        {work.primaryContributorLabel && (
          <Space $h={{ size: 'sm', properties: ['margin-right'] }}>
            <LinkLabels items={[{ text: work.primaryContributorLabel }]} />
          </Space>
        )}

        {work.productionDates.length > 0 && (
          <LinkLabels
            heading="Date"
            items={[{ text: work.productionDates[0] }]}
          />
        )}

        {work.referenceNumber && (
          <LinkLabels
            heading="Reference"
            items={[{ text: work.referenceNumber }]}
          />
        )}

        <Space $v={{ size: 'sm', properties: ['margin-top'] }}>
          <WorkLink
            id={work.id}
            className={typography('body', 'md', 'regular')}
            style={{ display: 'flex', alignItems: 'center' }}
          >
            Catalogue details
            <Space
              $h={{ size: 'xs', properties: ['margin-left'] }}
              style={{ display: 'flex', alignItems: 'center' }}
            >
              <Icon icon={arrow} iconColor="white" matchText />
            </Space>
          </WorkLink>
        </Space>
      </Inner>

      <Inner>
        <AccordionItem
          title="Licence and re-use"
          dataGtmProps={{ trigger: 'licence_and_re_use' }}
        >
          <div className={typography('body', 'sm', 'regular')}>
            {license && license.label && (
              <p>
                <strong>Licence:</strong>{' '}
                {license.url ? (
                  <NextLink href={license.url}>{license.label}</NextLink>
                ) : (
                  <span>{license.label}</span>
                )}
              </p>
            )}
            <p>
              <strong>Credit:</strong> {removeTrailingFullStop(work.title)}.{' '}
              {digitalLocation?.credit && <>{digitalLocation?.credit}. </>}
              Source: <WorkLink id={work.id}>Wellcome Collection</WorkLink>.
            </p>

            {locationOfWork && (
              <p>
                <strong>Provider: </strong>
                {locationOfWork.contents}
              </p>
            )}
          </div>
        </AccordionItem>

        {tree.length > 0 && (
          <AccordionItem
            title="Contents"
            dataGtmProps={{ trigger: 'contents' }}
            defaultOpen
          >
            <div style={{ overflow: 'auto' }}>
              <WorksTree hasStructures={hasStructures} isDarkMode>
                <NestedList
                  currentWorkId={work.id}
                  tree={tree}
                  setTree={setTree}
                  items={tree}
                  level={1}
                  tabbableId={tabbableId}
                  setTabbableId={setTabbableId}
                  ItemRenderer={DownloadItemRenderer}
                  itemRendererProps={{
                    linkToCanvas: true,
                    workId: work.id,
                    canvasIndexById,
                    currentCanvasIndex: query.canvas,
                    itemOnClick: () => setIsMobileSidebarActive(false),
                    canvases: transformedManifest?.canvases,
                  }}
                  shouldFetchChildren={false}
                  firstItemTabbable
                  showFirstLevelGuideline
                  isDarkMode
                />
              </WorksTree>
            </div>
          </AccordionItem>
        )}

        {hasStructures && hasOnlyRenderableImages && (
          <AccordionItem
            title="Contents"
            dataGtmProps={{ trigger: 'contents' }}
          >
            <ViewerStructures />
          </AccordionItem>
        )}

        {isMultiPartWork && (
          <AccordionItem title="Volumes" dataGtmProps={{ trigger: 'volumes' }}>
            <MultipleManifestList />
          </AccordionItem>
        )}
      </Inner>

      {searchService && (
        <Inner>
          <IIIFSearchWithin />
        </Inner>
      )}
    </>
  );
};

export default ViewerSidebar;
