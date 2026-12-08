import type { Context as KoaContext, Next } from 'koa';

import { Context } from '@weco/common/server-data/toggles';
import { isFeatureFlagOn } from '@weco/identity/utils/feature-flags';

// Every sign-in link, the header's included, and sign-up come through here.
// The route is mounted by the Auth0 SDK, so it's caught in the Koa server.
export const LOGIN_PATH = '/account/api/auth/login';

export const pauseLogin = async (ctx: KoaContext, next: Next) => {
  if (await isFeatureFlagOn(ctx.req as Context['req'], 'disableLogin')) {
    ctx.redirect('/account/paused');
    return;
  }

  await next();
};
