import { ServerResponse } from 'http';
import { GetServerSidePropsContext } from 'next';

import { appError } from '.';

// The page has already set its cache time by the time it calls appError
const contextWithCacheTime = () => {
  const res = new ServerResponse({ method: 'GET' } as never);
  res.setHeader('Cache-Control', 'max-age=3600, stale-if-error=86400');
  return { res } as unknown as GetServerSidePropsContext;
};

describe('appError', () => {
  it('sends no-store with a 5xx, so CloudFront does not keep the error', () => {
    const context = contextWithCacheTime();

    appError(context, 500, 'Catalogue API error');

    expect(context.res.statusCode).toBe(500);
    expect(context.res.getHeader('Cache-Control')).toBe('no-store');
  });

  it("leaves the page's cache time on a 4xx", () => {
    const context = contextWithCacheTime();

    appError(context, 404, 'Not found');

    expect(context.res.statusCode).toBe(404);
    expect(context.res.getHeader('Cache-Control')).toBe(
      'max-age=3600, stale-if-error=86400'
    );
  });
});
