import { NextApiRequest, NextApiResponse } from 'next';

import handler from '@weco/identity/pages/api/auth/signup';

// The real module pulls in the auth0 SDK, which is ESM-only and can't be
// loaded by jest's CommonJS transform
jest.mock('@weco/identity/utils/auth0', () => ({
  __esModule: true,
  IDENTITY_BASE_PATH: '/account',
}));

const mockIsSignupDisabled = jest.fn();
jest.mock('@weco/identity/utils/identity-api', () => ({
  isSignupDisabled: (...args: unknown[]) => mockIsSignupDisabled(...args),
}));

const makeRequest = (query: Record<string, string> = {}) =>
  ({ query }) as unknown as NextApiRequest;

const makeResponse = () => {
  const res = { redirect: jest.fn() };
  return res as unknown as NextApiResponse & { redirect: jest.Mock };
};

describe('/api/auth/signup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsSignupDisabled.mockResolvedValue(false);
  });

  it('sends people to the Auth0 sign-up screen, keeping returnTo', async () => {
    const res = makeResponse();
    await handler(makeRequest({ returnTo: '/works/rp9jnamu' }), res);

    expect(res.redirect).toHaveBeenCalledWith(
      '/account/api/auth/login?returnTo=%2Fworks%2Frp9jnamu&screen_hint=signup'
    );
  });

  it('sends people to the paused page while sign-up is paused', async () => {
    mockIsSignupDisabled.mockResolvedValue(true);
    const res = makeResponse();
    await handler(makeRequest(), res);

    expect(res.redirect).toHaveBeenCalledWith('/account/signup-paused');
  });
});
