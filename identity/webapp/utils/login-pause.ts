import type { Context as KoaContext, Next } from 'koa';

import { getCachedToggles } from '@weco/common/server-data';
import {
  Context,
  getTogglesFromContext,
} from '@weco/common/server-data/toggles';

// Every sign-in link, the header's included, and sign-up come through here.
// The route is mounted by the Auth0 SDK, so it's caught in the Koa server.
export const LOGIN_PATH = '/account/api/auth/login';

export const pauseLogin = async (ctx: KoaContext, next: Next) => {
  const togglesResp = await getCachedToggles();
  // cookies-next parses the Cookie header when req.cookies isn't set
  const { featureFlags } = getTogglesFromContext(togglesResp, {
    req: ctx.req as Context['req'],
  });

  if (featureFlags.disableLogin) {
    ctx.redirect('/account/paused');
    return;
  }

  await next();
};
