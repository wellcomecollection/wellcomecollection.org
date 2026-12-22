import { IncomingMessage, ServerResponse } from 'http';
import { Context } from 'koa';
import compose from 'koa-compose';
import { parse, UrlWithParsedQuery } from 'url';

import { withPrismicPreviewStatus } from './withPrismicPreviewStatus';

export const withCachedValues = compose([withPrismicPreviewStatus]);

type Handle = (
  req: IncomingMessage,
  res: ServerResponse,
  parsedUrl?: UrlWithParsedQuery | undefined
) => Promise<void>;

export function handleAllRoute(handle: Handle) {
  return async function (ctx: Context, extraCtxParams = {}) {
    const parsedUrl = parse(ctx.request.url, true);
    const query = {
      ...parsedUrl.query,
      ...extraCtxParams,
    };
    const url = {
      ...parsedUrl,
      query,
    };
    await handle(ctx.req, ctx.res, url);
    ctx.respond = false;
  };
}
