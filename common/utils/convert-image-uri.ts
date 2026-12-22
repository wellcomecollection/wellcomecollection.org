import urlTemplate from 'url-template';

const PRISMIC_BASE_URI = 'https://images.prismic.io/wellcomecollection';
export const IIIF_IMAGE_URI = 'https://iiif.wellcomecollection.org/image/';
export const IIIF_THUMBS_URI = 'https://iiif.wellcomecollection.org/thumbs/';

function determineSrc(url: string): string {
  if (url.startsWith(PRISMIC_BASE_URI)) {
    return 'prismic';
  } else if (url.startsWith(IIIF_IMAGE_URI)) {
    return 'iiif';
  } else {
    return 'unknown';
  }
}

function determineIfGif(originalUriPath: string): boolean {
  return originalUriPath.includes('.gif');
}

function determineFinalFormat(originalUriPath: string): string {
  if (originalUriPath.includes('.png')) {
    return 'png';
  } else {
    return 'jpg';
  }
}

type PrismicUriOpts = {
  auto?: string;
  rect?: string;
  w?: number | 'full';
  h?: number;
};

function prismicImageTemplate(baseUrl: string) {
  const templateString = `${baseUrl}?auto={auto}&rect={rect}&w={w}&h={h}`;
  const template = urlTemplate.parse(templateString);
  return (opts: PrismicUriOpts) => {
    return template.expand(opts);
  };
}

export type IIIFUriProps = {
  region?: string;
  size?: string;
  rotation?: number;
  quality?: string;
  format?: string;
};

export function iiifImageTemplate(
  infoJsonLocation: string
): (opts: IIIFUriProps) => string {
  const baseUrl = infoJsonLocation.replace('/info.json', '');
  const templateString = `${baseUrl}/{region}/{size}/{rotation}/{quality}.{format}`;
  const defaultOpts = {
    region: 'full',
    size: 'full',
    rotation: 0,
    quality: 'default',
    format: 'jpg',
  };
  const template = urlTemplate.parse(templateString);
  return (opts: IIIFUriProps) => template.expand({ ...defaultOpts, ...opts });
}

function paramsToObject(entries: IterableIterator<[string, string]>) {
  return Array.from(entries).reduce<Record<string, string>>((acc, curr) => {
    const [key, value] = curr;
    acc[key] = value;
    return acc;
  }, {});
}

function prismicTemplateParts( // gets the params from the original Prismic image url so they can be manipulated
  originalUri: string,
  requiredSize: number | 'full'
) {
  const url = new URL(originalUri);
  const base = `${url.origin}${url.pathname}`;
  const urlParams = url.searchParams;
  const width = urlParams && urlParams.get('w');
  const height = urlParams && urlParams.get('h');
  const params =
    urlParams && typeof requiredSize === 'number' && width && height
      ? {
          ...paramsToObject(urlParams.entries()),
          w: requiredSize,
          h: Math.round((requiredSize / Number(width)) * Number(height)),
        }
      : {
          ...paramsToObject(urlParams.entries()),
          w: requiredSize,
        };
  return {
    base,
    params,
  };
}

export function convertIiifImageUri(
  originalUri: string,
  requiredSize: number | 'full',
  sizeByHeight?: boolean
): string {
  const isNotIiif =
    !originalUri.startsWith(IIIF_IMAGE_URI) &&
    !originalUri.startsWith(IIIF_THUMBS_URI);

  if (determineIfGif(originalUri) || isNotIiif) {
    return originalUri;
  } else if (originalUri.startsWith(IIIF_THUMBS_URI)) {
    return originalUri.replace('!200,200', `!${requiredSize},${requiredSize}`);
  } else {
    const imageIdentifier = originalUri
      .split(IIIF_IMAGE_URI)[1]
      .split('/', 2)[0];

    // Extract rotation from original URL if present
    // IIIF Image API format: {identifier}/{region}/{size}/{rotation}/{quality}.{format}
    // https://iiif.io/api/image/3.0/#21-image-request-uri-syntax
    // For well-formed IIIF URLs, after splitting by base URL and then by '/':
    //   urlParts[0] = identifier, [1] = region, [2] = size, [3] = rotation, [4] = quality.format
    const urlParts = originalUri.split(IIIF_IMAGE_URI)[1].split('/');
    const rotationPart = urlParts[3]; // Assumes well-formed IIIF URL with all required parameters
    const rotation = rotationPart ? parseInt(rotationPart, 10) : undefined;

    const size = sizeByHeight ? `,${requiredSize}` : `${requiredSize},`;
    const params = {
      size: requiredSize === 'full' ? 'full' : `${size}`,
      format: determineFinalFormat(originalUri),
      ...(rotation !== undefined && !isNaN(rotation) && { rotation }),
    };
    return iiifImageTemplate(`${IIIF_IMAGE_URI}${imageIdentifier}`)(params);
  }
}

function convertPrismicImageUri(
  originalUri: string,
  requiredSize: number | 'full'
): string {
  if (!originalUri.startsWith(PRISMIC_BASE_URI)) {
    return originalUri;
  } else {
    const parts = prismicTemplateParts(originalUri, requiredSize);
    return prismicImageTemplate(parts.base)({
      ...parts.params,
    });
  }
}

export function convertImageUri(
  originalUri: string,
  requiredSize: number | 'full'
): string {
  switch (determineSrc(originalUri)) {
    case 'prismic':
      return convertPrismicImageUri(originalUri, requiredSize);

    case 'iiif':
      return convertIiifImageUri(originalUri, requiredSize);

    default:
      return originalUri;
  }
}
