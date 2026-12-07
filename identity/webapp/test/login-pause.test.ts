import type { Context as KoaContext } from 'koa';

import { pauseLogin } from '@weco/identity/utils/login-pause';

const mockFeatureFlags = jest.fn();
jest.mock('@weco/common/server-data', () => ({
  getCachedToggles: async () => ({}),
}));
jest.mock('@weco/common/server-data/toggles', () => ({
  getTogglesFromContext: () => ({ featureFlags: mockFeatureFlags() }),
}));

const makeCtx = () =>
  ({ req: {}, redirect: jest.fn() }) as unknown as KoaContext & {
    redirect: jest.Mock;
  };

describe('pauseLogin', () => {
  it('passes the login on to Next.js normally', async () => {
    mockFeatureFlags.mockReturnValue({});
    const ctx = makeCtx();
    const next = jest.fn();
    await pauseLogin(ctx, next);

    expect(next).toHaveBeenCalled();
    expect(ctx.redirect).not.toHaveBeenCalled();
  });

  it('sends people to the paused page while login is paused', async () => {
    mockFeatureFlags.mockReturnValue({ disableLogin: true });
    const ctx = makeCtx();
    const next = jest.fn();
    await pauseLogin(ctx, next);

    expect(ctx.redirect).toHaveBeenCalledWith('/account/paused');
    expect(next).not.toHaveBeenCalled();
  });
});
