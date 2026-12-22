import * as prismic from '@prismicio/client';

import { ImageType } from '@weco/common/model/image';
import { isUndefined } from '@weco/common/utils/type-guards';

import { transformTaslFromString } from '.';

// when images have crops, event if the image isn't attached, we get e.g.
// { '32:15': {}, '16:9': {}, square: {} }
function isImageLink(
  maybeImage: prismic.EmptyImageFieldImage | prismic.FilledImageFieldImage
): maybeImage is prismic.FilledImageFieldImage {
  return Boolean(maybeImage && maybeImage.dimensions);
}

export function transformImage(
  maybeImage:
    prismic.EmptyImageFieldImage | prismic.FilledImageFieldImage | undefined
): ImageType | undefined {
  return maybeImage && isImageLink(maybeImage)
    ? transformFilledImage(maybeImage)
    : undefined;
}

type SimpleCrops = NonNullable<ImageType['simpleCrops']>;
type SimpleCrop = NonNullable<SimpleCrops[keyof SimpleCrops]>;

// These are the props returned on a prismic image object
const prismicImageProps = ['dimensions', 'alt', 'copyright', 'url'];

function startsWith(s: string, prefix: string): boolean {
  return s.indexOf(prefix) === 0;
}

// We don't export this, as we probably always want to check ^ first
function transformFilledImage(image: prismic.FilledImageFieldImage): ImageType {
  const tasl = transformTaslFromString(image.copyright);
  const cropFields = image as unknown as Record<
    string,
    prismic.EmptyImageFieldImage | prismic.FilledImageFieldImage
  >;
  const crops = Object.keys(image)
    .filter(key => prismicImageProps.indexOf(key) === -1)
    .reduce<Record<string, ImageType>>((acc, key) => {
      const crop = cropFields[key];
      if (isImageLink(crop)) {
        acc[key] = transformFilledImage(crop);
      }
      return acc;
    }, {});

  const alt = image.alt!;

  const simpleCrops = Object.keys(crops)
    .filter(key => {
      return (
        crops[key].alt === alt &&
        JSON.stringify(crops[key].tasl) === JSON.stringify(tasl)
      );
    })
    .reduce<Record<string, SimpleCrop>>((acc, key) => {
      // Look to see if the simple crop is just the original crop with some
      // extra query parameters, e.g.
      //
      //      contentUrl = "https://example.org/cat.jpg"
      //      croppedUrl = "https://example.org/cat.jpg&rect=0,361,2566,1203"
      //
      // If so, we just include the suffix -- the full URL will be reconstructed
      // by the getCrop() method later.
      if (startsWith(crops[key].contentUrl, image.url)) {
        acc[key] = {
          contentUrlSuffix: crops[key].contentUrl.slice(image.url.length),
          width: crops[key].width,
          height: crops[key].height,
        };
      } else {
        acc[key] = {
          contentUrl: crops[key].contentUrl,
          width: crops[key].width,
          height: crops[key].height,
        };
      }
      return acc;
    }, {});

  const richCrops = Object.keys(crops)
    .filter(key => isUndefined(simpleCrops[key]))
    .reduce<Record<string, ImageType>>((acc, key) => {
      acc[key] = crops[key];
      return acc;
    }, {});

  return {
    contentUrl: image.url,
    width: image.dimensions.width,
    height: image.dimensions.height,
    alt,
    tasl,
    simpleCrops: Object.keys(simpleCrops).length > 0 ? simpleCrops : undefined,
    richCrops: Object.keys(richCrops).length > 0 ? richCrops : undefined,
  };
}
