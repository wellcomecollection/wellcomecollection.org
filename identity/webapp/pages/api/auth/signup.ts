import { NextApiRequest, NextApiResponse } from 'next';

import { IDENTITY_BASE_PATH } from '@weco/identity/utils/auth0';
import { isSignupDisabled } from '@weco/identity/utils/identity-api';

// This will redirect the user directly to the sign-up page: the SDK's login
// handler forwards arbitrary authorization params from the query string.
//
// See
// https://community.auth0.com/t/how-do-i-redirect-users-directly-to-the-hosted-signup-page/42520
export default async (
  req: NextApiRequest,
  res: NextApiResponse
): Promise<void> => {
  // Every sign-up link, including /signup, comes through here
  if (await isSignupDisabled(req)) {
    res.redirect(`${IDENTITY_BASE_PATH}/signup-paused`);
    return;
  }

  // Forward any query params (eg returnTo) to the login handler, as the v3
  // signup handler did, but always force the signup screen.
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(req.query)) {
    for (const v of Array.isArray(value) ? value : [value]) {
      if (typeof v === 'string') params.append(key, v);
    }
  }
  params.set('screen_hint', 'signup');

  res.redirect(`${IDENTITY_BASE_PATH}/api/auth/login?${params.toString()}`);
};
