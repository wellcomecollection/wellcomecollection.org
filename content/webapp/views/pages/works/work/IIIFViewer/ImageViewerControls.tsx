import { FunctionComponent } from 'react';
import styled from 'styled-components';

import { rotateRight, zoomIn } from '@weco/common/icons';
import { useFeatureFlags } from '@weco/common/server-data/Context';
import Control from '@weco/common/views/components/Control';
import Space from '@weco/common/views/components/styled/Space';
import { useItemViewerContext } from '@weco/content/contexts/ItemViewerContext';
import { CanvasRotatedImage } from '@weco/content/types/item-viewer';

const ImageViewerControlsWrapper = styled.div<{ $showControls?: boolean }>`
  position: absolute;
  bottom: 5%;
  right: 10%;
  z-index: 1;
  opacity: ${props => (props.$showControls ? 1 : 0)};
  transition: opacity 300ms ease;
  display: flex;

  /* TODO: keep an eye on https://github.com/openseadragon/openseadragon/issues/1586
    for a less heavy handed solution to Openseadragon breaking on touch events */
  &,
  button,
  a {
    touch-action: none;
  }

  button {
    display: block;
  }

  .icon {
    margin: 0;
  }
`;

function updateRotatedImages({
  rotatedImages,
  canvasNumber,
}: {
  rotatedImages: CanvasRotatedImage[];
  canvasNumber: number;
}): CanvasRotatedImage[] {
  const matchingIndex = rotatedImages.findIndex(
    rotatedImage => rotatedImage.canvas === canvasNumber
  );
  if (matchingIndex >= 0) {
    return rotatedImages.map((rotatedImage, i) => {
      if (matchingIndex === i) {
        const currentRotationValue = rotatedImages[matchingIndex].rotation;
        const newRotationValue =
          currentRotationValue < 270 ? currentRotationValue + 90 : 0;
        return {
          canvas: rotatedImage.canvas,
          rotation: newRotationValue,
        };
      } else {
        return rotatedImage;
      }
    });
  } else {
    return [
      ...rotatedImages,
      {
        canvas: canvasNumber,
        rotation: 90,
      },
    ];
  }
}

const ImageViewerControls: FunctionComponent = () => {
  const {
    showControls,
    rotatedImages,
    query,
    setRotatedImages,
    setShowZoomed,
  } = useItemViewerContext();
  const { brandIcons: showBrandIcons } = useFeatureFlags();

  return (
    <ImageViewerControlsWrapper $showControls={showControls}>
      <Space
        $h={{ size: 'xs', properties: ['margin-left'] }}
        $v={{ size: 'md', properties: ['margin-bottom'] }}
      >
        <Control
          colorScheme="black-on-white"
          text="Zoom in"
          icon={zoomIn}
          clickHandler={() => {
            setShowZoomed(true);
          }}
        />
      </Space>
      <Space
        $h={{ size: 'xs', properties: ['margin-left'] }}
        $v={{ size: 'md', properties: ['margin-bottom'] }}
      >
        <Control
          colorScheme="black-on-white"
          text="Rotate"
          icon={rotateRight}
          iconRotate={showBrandIcons ? 90 : undefined}
          clickHandler={() => {
            setRotatedImages(
              updateRotatedImages({
                rotatedImages,
                canvasNumber: query.canvas,
              })
            );
          }}
        />
      </Space>
    </ImageViewerControlsWrapper>
  );
};

export default ImageViewerControls;
