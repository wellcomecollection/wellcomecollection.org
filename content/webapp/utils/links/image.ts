import { ParsedUrlQuery } from 'querystring';

import { LinkProps } from '@weco/common/model/link-props';
import {
  encodeQuery,
  FromCodecMap,
  maybeNumberCodec,
  stringCodec,
} from '@weco/common/utils/routes';

const emptyImageProps: ImageProps = {
  id: '',
  workId: '',
  resultPosition: undefined,
};

const codecMap = {
  id: stringCodec,
  workId: stringCodec,
  resultPosition: maybeNumberCodec,
};

type ImageProps = FromCodecMap<typeof codecMap>;

const toQuery: (props: ImageProps) => ParsedUrlQuery = props => {
  return encodeQuery<ImageProps>(props, codecMap);
};

function toWorksImagesLink(partialProps: Partial<ImageProps>): LinkProps {
  const props: ImageProps = {
    ...emptyImageProps,
    ...partialProps,
  };
  const query = toQuery(props);

  return {
    href: {
      pathname: '/works/[workId]/images',
      query: {
        workId: props.workId,
        ...query,
      },
    },
  };
}

export { toWorksImagesLink };
