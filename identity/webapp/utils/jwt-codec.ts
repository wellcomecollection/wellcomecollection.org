import { JwtPayload, verify } from 'jsonwebtoken';

// we need some jwt encoding to deal with passing data to an auth0 action
// https://auth0.com/docs/customize/actions/flows-and-triggers/login-flow/redirect-with-actions#pass-data-back-to-auth0

export type RegistrationInputs = {
  firstName: string;
  lastName: string;
  termsAndConditions: boolean;
};

// we first need to decode the session token we receive on redirecting from the post-login flow action
// this token will come from request query when this handler is used in the context of the registration form i.e. req.query.session_token
export const decodeToken = (
  token?: string,
  secret?: string
): JwtPayload | string => {
  try {
    if (!token || !secret) {
      throw new Error('no token or secret detected');
    }
    const decoded = verify(token, secret);
    return decoded;
  } catch {
    throw new Error('Invalid session_token in decode');
  }
};
