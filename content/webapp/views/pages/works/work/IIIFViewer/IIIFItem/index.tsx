import {
  ChoiceBody,
  ContentResource,
  InternationalString,
} from '@iiif/presentation-3';
import Router from 'next/router';
import {
  FunctionComponent,
  ReactNode,
  RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import styled from 'styled-components';

import { useKiosk } from '@weco/common/contexts/KioskContext';
import { useUserContext } from '@weco/common/contexts/UserContext';
import {
  restrictedItemMessage,
  unavailableContentMessage,
} from '@weco/common/data/microcopy';
import { LinkProps } from '@weco/common/model/link-props';
import { typography } from '@weco/common/utils/classnames';
import { iiifImageTemplate } from '@weco/common/utils/convert-image-uri';
import {
  ContaineredLayout,
  gridSize12,
} from '@weco/common/views/components/Layout';
import Space from '@weco/common/views/components/styled/Space';
import { useItemViewerContext } from '@weco/content/contexts/ItemViewerContext';
import useIIIFProbeService from '@weco/content/hooks/useIIIFProbeService';
import useOnScreen from '@weco/content/hooks/useOnScreen';
import useSkipInitialEffect from '@weco/content/hooks/useSkipInitialEffect';
import { fetchCanvasOcr } from '@weco/content/services/iiif/fetch/canvasOcr';
import { transformCanvasOcr } from '@weco/content/services/iiif/transformers/canvasOcr';
import { missingAltTextMessage } from '@weco/content/services/wellcome/catalogue/works';
import { IIIFItemProps, TransformedCanvas } from '@weco/content/types/manifest';
import { hasRestrictedItem } from '@weco/content/utils/iiif/v3';
import {
  getFileSize,
  getImageServiceFromItem,
  getLabelString,
} from '@weco/content/utils/iiif/v3';
import type { TransformedAuthService } from '@weco/content/utils/iiif/v3';
import { getFileLabel, hasRealLabel } from '@weco/content/utils/works';
import AudioPlayer from '@weco/content/views/components/AudioPlayer';
import BetaMessage from '@weco/content/views/components/BetaMessage';
import { toWorksItemLink } from '@weco/content/views/components/ItemLink';
import VideoPlayer from '@weco/content/views/components/VideoPlayer';
import { getVideoAspectRatio } from '@weco/content/views/components/VideoPlayer/VideoPlayer.helpers';
import ImageViewer from '@weco/content/views/pages/works/work/IIIFViewer/ImageViewer';
import { arrayIndexToQueryParam } from '@weco/content/views/pages/works/work/work.helpers';
import RestrictedItemMessage from '@weco/content/views/pages/works/work/work.RestrictedItemMessage';

import IIIFItemDownload from './IIIFItem.Download';
import IIIFItemPdf from './IIIFItem.Pdf';
import Transcript from './IIIFItem.Transcript';
import { getPdfTranscripts } from './IIIFItem.Transcript.helpers';

const MessageContainer = styled.div`
  position: relative;
  top: 50%;
  transform: translateY(-50%);
  min-width: 300px;
  max-width: 80%;
  margin: 0 auto;
  border: 1px solid ${props => props.theme.color('neutral.600')};
  height: 80%;
  padding: 10%;
`;

const RestrictedMessage = styled.div`
  margin: 2em auto 0;
  padding: 0 2em;

  p {
    margin: 0;
  }
`;

const ImageItemLayout = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
`;

const ImageViewerContainer = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
`;

const ImageViewerPositioned = styled.div`
  position: absolute;
  inset: 0;
`;

const ItemWrapper = styled(Space)<{ $isRestricted?: boolean }>`
  position: relative;
  height: 100%;

  &.audio-wrapper,
  &.video-wrapper,
  &.download-wrapper {
    max-width: 80%;
    margin: 2em auto;
    max-height: calc(100% - 4em);
  }
`;

const VideoFrame = styled.div<{
  $aspectRatio: string;
  $transcriptCount: number;
}>`
  position: relative;
  aspect-ratio: ${props => props.$aspectRatio};
  max-width: 100%;
  max-height: ${props =>
    props.$transcriptCount > 0
      ? `calc(100% - ${props.theme.spacingUnits['400']} - ${props.$transcriptCount * 1.5}rem)`
      : '100%'};
  margin: 0 auto;

  video {
    width: 100%;
    height: 100%;
  }
`;

const BelowVideo = styled.div`
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
`;

const Choice: FunctionComponent<
  ItemProps & { RenderItem: FunctionComponent<ItemProps> }
> = ({
  canvas,
  item,
  placeholderId,
  titleOverride,
  RenderItem,
  exclude,
  i,
  itemUrl,
  isDark,
  externalAccessService,
  shouldScrollToUpdateUrl,
}) => {
  // We may have multiple items, such as videos of different formats
  // but we only show the first of these currently
  if ('items' in item) {
    const firstItem = item.items[0];
    if (typeof firstItem !== 'string' && 'id' in firstItem) {
      return (
        <RenderItem
          key={firstItem.id}
          item={firstItem}
          i={i}
          canvas={canvas}
          placeholderId={placeholderId}
          titleOverride={titleOverride}
          exclude={exclude}
          itemUrl={itemUrl}
          isDark={isDark}
          externalAccessService={externalAccessService}
          shouldScrollToUpdateUrl={shouldScrollToUpdateUrl}
        />
      );
    }
  }
  return null;
};

const IIIFImage: FunctionComponent<{
  index: number;
  item: ItemProps['item'];
  canvas: TransformedCanvas;
  isRestricted?: boolean;
  setImageRect?: (v: DOMRect) => void;
  setImageContainerRect?: (v: DOMRect) => void;
}> = ({
  index,
  item,
  canvas,
  isRestricted,
  setImageRect,
  setImageContainerRect,
}) => {
  const [ocrText, setOcrText] = useState(missingAltTextMessage);
  const imageService = getImageServiceFromItem(item);
  const imageUrl = imageService?.['@id'] || '';
  const urlTemplate = imageUrl ? iiifImageTemplate(imageUrl) : undefined;

  useEffect(() => {
    const fetchOcr = async () => {
      const ocrText = await fetchCanvasOcr(canvas);
      const ocrString = transformCanvasOcr(ocrText);
      setOcrText(ocrString || missingAltTextMessage);
    };
    fetchOcr();
  }, []);

  if (urlTemplate) {
    return (
      <ImageItemLayout>
        {isRestricted && (
          <RestrictedMessage>
            <RestrictedItemMessage />
          </RestrictedMessage>
        )}
        <ImageViewerContainer>
          <ImageViewerPositioned>
            <ImageViewer
              imageUrl={imageUrl}
              id={imageUrl}
              width={canvas.width || 0}
              height={canvas.height || 0}
              index={index}
              alt={ocrText}
              urlTemplate={urlTemplate}
              setImageRect={setImageRect}
              setImageContainerRect={setImageContainerRect}
            />
          </ImageViewerPositioned>
        </ImageViewerContainer>
      </ImageItemLayout>
    );
  } else {
    return <img src={item.id} alt={ocrText} />;
  }
};

type ItemProps = {
  canvas: TransformedCanvas;
  item: IIIFItemProps;
  i: number;
  placeholderId?: string;
  titleOverride?: string;
  exclude: (ContentResource['type'] | 'Audio' | ChoiceBody['type'])[]; // Allows us to prevent specific types being rendered
  setImageRect?: (v: DOMRect) => void;
  setImageContainerRect?: (v: DOMRect) => void;
  itemUrl?: LinkProps;
  isDark?: boolean;
  externalAccessService?: TransformedAuthService;
  shouldScrollToUpdateUrl?: boolean;
};

const PublicRestrictedMessage: FunctionComponent<{
  externalAccessService?: TransformedAuthService;
}> = ({ externalAccessService }) => {
  return (
    <MessageContainer>
      {externalAccessService?.label && (
        <h2 className={typography('body', 'lg', 'strong')}>
          {externalAccessService.label}
        </h2>
      )}

      <div className={typography('body', 'md', 'regular')}>
        {externalAccessService?.description && (
          <div
            className={typography('body', 'md', 'regular')}
            dangerouslySetInnerHTML={{
              __html: externalAccessService.description,
            }}
          />
        )}
        {restrictedItemMessage}
      </div>
    </MessageContainer>
  );
};

const IIIFItemWrapper: FunctionComponent<{
  shouldShowItem: boolean;
  className: string;
  isRestricted: boolean;
  isProbeOk: boolean;
  externalAccessService?: TransformedAuthService;
  children: ReactNode | undefined;
  containerRef?: RefObject<HTMLDivElement | null>;
  removeRestrictedMessage?: boolean;
}> = ({
  shouldShowItem,
  className,
  isRestricted,
  isProbeOk,
  externalAccessService,
  children,
  containerRef,
  removeRestrictedMessage = false,
}) => {
  if (shouldShowItem) {
    return (
      <ItemWrapper ref={containerRef}>
        <PublicRestrictedMessage
          externalAccessService={externalAccessService}
        />
      </ItemWrapper>
    );
  } else {
    return (
      <ItemWrapper
        $isRestricted={isRestricted}
        className={className}
        ref={containerRef}
      >
        {isRestricted && !removeRestrictedMessage && (
          <RestrictedMessage>
            <RestrictedItemMessage />
          </RestrictedMessage>
        )}
        {(!isRestricted || isProbeOk) && children}
      </ItemWrapper>
    );
  }
};

// Wraps IIIFItemWrapper with an intersection observer that keeps the URL in
// sync with the visible canvas when scrolling through images in the viewer.
// Only used for the IIIFImage case because we only scroll when all items are images
const IIIFItemWrapperWithObserver: FunctionComponent<{
  shouldShowItem: boolean;
  className: string;
  isRestricted: boolean;
  isProbeOk: boolean;
  externalAccessService?: TransformedAuthService;
  children: ReactNode | undefined;
  index: number;
  removeRestrictedMessage?: boolean;
}> = ({
  shouldShowItem,
  className,
  isRestricted,
  isProbeOk,
  externalAccessService,
  children,
  index,
  removeRestrictedMessage = false,
}) => {
  const { work, mainAreaRef, query } = useItemViewerContext();
  const ref = useRef<HTMLDivElement>(null);
  const isOnScreen = useOnScreen({
    root: mainAreaRef?.current || undefined,
    ref,
    threshold: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
  });

  useSkipInitialEffect(() => {
    if (isOnScreen) {
      const link = toWorksItemLink({
        workId: work.id,
        props: {
          manifest: query.manifest,
          query: query.query,
          canvas: arrayIndexToQueryParam(index),
          shouldScrollToCanvas: false,
        },
      });
      Router.replace(link.href);
    }
  }, [isOnScreen]);

  return (
    <IIIFItemWrapper
      shouldShowItem={shouldShowItem}
      className={className}
      isRestricted={isRestricted}
      isProbeOk={isProbeOk}
      externalAccessService={externalAccessService}
      containerRef={ref}
      removeRestrictedMessage={removeRestrictedMessage}
    >
      {children}
    </IIIFItemWrapper>
  );
};

function getItemLabel(
  item: IIIFItemProps,
  canvas: TransformedCanvas
): string | undefined {
  if ('label' in item) {
    return getLabelString(item.label as InternationalString);
  }
  return hasRealLabel(canvas.label?.trim()) ? canvas.label : undefined;
}

const IIIFItem: FunctionComponent<ItemProps> = ({
  canvas,
  item,
  placeholderId,
  titleOverride,
  i,
  exclude,
  setImageRect,
  setImageContainerRect,
  itemUrl,
  isDark,
  externalAccessService,
  shouldScrollToUpdateUrl,
}) => {
  const { userIsStaffWithRestricted } = useUserContext();
  const { isKiosk } = useKiosk();
  const isRestricted = hasRestrictedItem(canvas);
  const isProbeOk = useIIIFProbeService(canvas);
  const transcripts = isKiosk ? [] : getPdfTranscripts(canvas.supplementing);

  // Replace "image" with "item" in description if the item is not an image
  // or if it's an image but has originals, which means the image is just a placeholder for the original item
  const shouldRelabelImageAsItem =
    item.type !== 'Image' ||
    (item.type === 'Image' && canvas.original.length > 0);
  const adjustedExternalAccessService =
    externalAccessService && shouldRelabelImageAsItem
      ? {
          ...externalAccessService,
          description: externalAccessService.description
            ?.replace(/\bimage\b/gi, 'item')
            ?.replace(/\bviewed\b/gi, 'accessed'),
        }
      : externalAccessService;
  const shouldShowItem = isRestricted && !userIsStaffWithRestricted;
  const itemLabel = getItemLabel(item, canvas);

  if (item.type === 'Choice' && !exclude.includes('Choice')) {
    return (
      <Choice
        key={item.id}
        item={item}
        i={i}
        canvas={canvas}
        placeholderId={placeholderId}
        titleOverride={titleOverride}
        RenderItem={IIIFItem}
        exclude={exclude}
        setImageRect={setImageRect}
        setImageContainerRect={setImageContainerRect}
        itemUrl={itemUrl}
        isDark={isDark}
        externalAccessService={adjustedExternalAccessService}
        shouldScrollToUpdateUrl={shouldScrollToUpdateUrl}
      />
    );
  }

  const isAudioType =
    (item.type === 'Sound' && !exclude.includes('Sound')) ||
    (item.type === 'Audio' && !exclude.includes('Audio'));

  if (isAudioType && item.id) {
    return (
      <IIIFItemWrapper
        shouldShowItem={shouldShowItem}
        className="audio-wrapper"
        isRestricted={isRestricted}
        isProbeOk={isProbeOk}
        externalAccessService={adjustedExternalAccessService}
      >
        <AudioPlayer
          isDark={isDark}
          audioFile={item.id}
          title={getFileLabel(canvas.label, titleOverride ?? '')}
        />
        <Transcript transcripts={transcripts} hasDivider />
      </IIIFItemWrapper>
    );
  }

  if (item.type === 'Video' && !exclude.includes('Video')) {
    return (
      <IIIFItemWrapper
        shouldShowItem={shouldShowItem}
        className="video-wrapper"
        isRestricted={isRestricted}
        isProbeOk={isProbeOk}
        externalAccessService={adjustedExternalAccessService}
      >
        <VideoFrame
          $aspectRatio={getVideoAspectRatio(item)}
          $transcriptCount={transcripts.length}
        >
          <VideoPlayer
            placeholderId={placeholderId}
            video={item}
            showDownloadOptions
          />
          <BelowVideo>
            <Transcript transcripts={transcripts} />
          </BelowVideo>
        </VideoFrame>
      </IIIFItemWrapper>
    );
  }

  if (item.type === 'Text' && item.id && !exclude.includes('Text')) {
    return (
      <IIIFItemWrapper
        shouldShowItem={shouldShowItem}
        className="pdf-wrapper"
        isRestricted={isRestricted}
        isProbeOk={isProbeOk}
        externalAccessService={adjustedExternalAccessService}
      >
        <IIIFItemPdf
          src={item.id}
          label={itemLabel}
          fileSize={getFileSize(canvas)}
          format={'format' in item ? item.format : undefined}
        />
      </IIIFItemWrapper>
    );
  }

  if (item.type === 'Image' && !exclude.includes('Image')) {
    // If there are original items then the image is just a placeholder
    // for these so we show the download options for the original items
    // rather than the image itself
    if (canvas.original.length > 0) {
      return (
        <>
          {canvas.original.map(
            original =>
              original.id && (
                <IIIFItemWrapper
                  key={original.id}
                  shouldShowItem={shouldShowItem}
                  className="download-wrapper"
                  isRestricted={isRestricted}
                  isProbeOk={isProbeOk}
                  externalAccessService={adjustedExternalAccessService}
                >
                  <IIIFItemDownload
                    src={original.id}
                    label={itemLabel}
                    fileSize={getFileSize(canvas)}
                    format={'format' in original ? original.format : undefined}
                    showWarning
                  />
                </IIIFItemWrapper>
              )
          )}
        </>
      );
    } else {
      const imageContent = (
        <IIIFImage
          index={i}
          item={item}
          canvas={canvas}
          isRestricted={isRestricted}
          setImageRect={setImageRect}
          setImageContainerRect={setImageContainerRect}
        />
      );

      if (shouldScrollToUpdateUrl) {
        return (
          <IIIFItemWrapperWithObserver
            shouldShowItem={shouldShowItem}
            className="image-wrapper"
            isRestricted={isRestricted}
            isProbeOk={isProbeOk}
            externalAccessService={adjustedExternalAccessService}
            index={i}
            removeRestrictedMessage
          >
            {imageContent}
          </IIIFItemWrapperWithObserver>
        );
      }

      return (
        <IIIFItemWrapper
          shouldShowItem={shouldShowItem}
          className="image-wrapper"
          isRestricted={isRestricted}
          isProbeOk={isProbeOk}
          externalAccessService={adjustedExternalAccessService}
          removeRestrictedMessage
        >
          {imageContent}
        </IIIFItemWrapper>
      );
    }
  }

  // There are other types we don't do anything with at present, e.g. Dataset
  if (!exclude.includes(item.type)) {
    // If the item hasn't been purposefully excluded then we should show a message
    return (
      <ContaineredLayout gridSizes={gridSize12()}>
        <Space $v={{ size: 'md', properties: ['margin-bottom'] }}>
          <BetaMessage message={unavailableContentMessage} />
        </Space>
      </ContaineredLayout>
    );
  }
  return null;
};

export default IIIFItem;
