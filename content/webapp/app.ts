/* eslint-disable @typescript-eslint/no-require-imports */
// This needs to be the first module loaded in the application
require('@weco/common/services/apm/initApm')('content-server');
require('@weco/common/utils/redact-access-tokens').redactAccessTokensFromConsole();
import Router from '@koa/router';
import * as prismic from '@prismicio/client';
import Koa from 'koa';
import next from 'next';

import {
  handleAllRoute,
  withCachedValues,
} from '@weco/common/koa-middleware/withCachedValues';
import { init as initServerData } from '@weco/common/server-data';
import { apmErrorMiddleware } from '@weco/common/services/apm/errorMiddleware';
import { createClient as createPrismicClient } from '@weco/common/services/prismic/fetch';
import linkResolver from '@weco/common/services/prismic/link-resolver';
import { init as initArchiveCategories } from '@weco/content/server-data/archiveCategories';
import { buildStoriesRss } from '@weco/content/utils/rss';

const startedAt = new Date().toISOString();
const dev = process.env.NODE_ENV !== 'production';

// Next 16 defaults to Turbopack, which doesn't run the custom `webpack()`
// hook in common/next/next.config.js (moment-timezone swap, undici
// exclusion) - see --webpack in the build script too. Migrating that hook to
// Turbopack config is tracked separately. https://github.com/wellcomecollection/wellcomecollection.org/issues/13591
const nextApp = next({ dev, webpack: true });
const handle = nextApp.getRequestHandler();

const appPromise = nextApp
  .prepare()
  .then(async () => {
    await initServerData();
    await initArchiveCategories();

    const koaApp = new Koa();
    const router = new Router({
      // We have to enable case-sensitive routing to deal with a bizarre
      // choice of identifier from Prismic.  We have two pages with almost
      // identical IDs:
      //
      //    Schools
      //    https://wellcomecollection.prismic.io/documents~b=working&c=published&l=en-gb/Wuw2MSIAACtd3StS/
      //
      //    RawMinds
      //    https://wellcomecollection.prismic.io/documents~b=working&c=published&l=en-gb/Wuw2MSIAACtd3Sts/
      //
      // They differ only in that final 's/S', and for added complication we
      // redirect the /pages/<school ID> because it's a vanity URL.
      //
      // With case-insensitive routing, we were redirecting /pages/<RawMinds ID>
      // to /schools, which is wrong.
      sensitive: true,
    });

    koaApp.use(apmErrorMiddleware);
    koaApp.use(withCachedValues);

    // Add a naive healthcheck endpoint for the load balancer
    router.get('/management/healthcheck', async ctx => {
      ctx.body = {
        status: 'ok',
      };
    });

    // Lets deploy tooling confirm which commit is live; must never be cached.
    // The contract this implements: https://backplane.wellcome.digital/guides/manifest-endpoint
    router.get('/management/manifest', async ctx => {
      ctx.set(
        'Cache-Control',
        'private, no-cache, no-store, max-age=0, must-revalidate'
      );
      ctx.body = {
        commit: process.env.BUILD_COMMIT || 'unknown',
        startedAt,
      };
    });

    // This content is served from rss.wellcomecollection.org/stories
    // See cache/cloudfront_rss.tf for the CloudFront distribution.
    router.get('/rss', async ctx => {
      ctx.type = 'application/xml';
      ctx.body = await buildStoriesRss(ctx);
    });

    router.get('/preview', async ctx => {
      // Kill any cookie we had set, as it think it is causing issues.
      ctx.cookies.set(prismic.cookie.preview);

      const client = createPrismicClient();
      client.enableAutoPreviewsFromReq(ctx.request);

      /**
       * This is because the type in api.resolve are not true
       */
      const retypedLinkResolver: prismic.LinkResolverFunction = doc => {
        return (linkResolver(doc) as string) || '/';
      };

      const url = await client.resolvePreviewURL({
        linkResolver: retypedLinkResolver,
        defaultURL: '/',
      });

      ctx.cookies.set('isPreview', 'true', {
        httpOnly: false,
      });

      ctx.redirect(url);
    });

    router.all('{/*path}', handleAllRoute(handle));

    koaApp.use(async (ctx, next) => {
      ctx.res.statusCode = 200;
      await next();
    });

    koaApp.use(router.routes());

    return koaApp;
  })
  .catch(ex => {
    console.error(ex.stack);
    process.exit(1);
  });

export default appPromise;
