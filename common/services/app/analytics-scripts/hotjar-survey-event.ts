import { getCookies } from 'cookies-next';

import { BetaTestPaths } from '@weco/toggles';

import {
  BETA_TESTS_VALUE_FUNCTION,
  WindowWithBetaTests,
} from './beta-tests-datalayer';

// Same rule as covers() in beta-tests-request.ts: the path itself or anything
// below it, so '/' matches the home page only
const isCoveredBy = (pathname: string, paths: readonly string[]): boolean =>
  paths.some(path => pathname === path || pathname.startsWith(`${path}/`));

// Pages the site-wide survey doesn't show on, as Next.js routes. Hotjar ignores
// a survey's URL rules once it targets an event, so they're kept here instead.
const SITE_SURVEY_EXCLUDED_ROUTES = [
  '/concepts/[conceptId]',
  '/works/[workId]/items',
  '/works/[workId]/images',
];

type Cookies = Record<string, string | undefined>;

// A preview isn't in beta_tests, so it's read from the test's own cookie
const previewedTestId = (
  pathname: string,
  betaTestPaths: BetaTestPaths,
  cookies: Cookies
): string | undefined =>
  betaTestPaths.find(
    test =>
      cookies[`toggle_${test.id}`] === 'true' &&
      isCoveredBy(pathname, test.paths)
  )?.id;

// From the dataLayer value, e.g. `testOne.v2.variant,testTwo.v1.control`
const assignedTestId = (dataLayerValue: string): string | undefined =>
  dataLayerValue
    .split(',')
    .find(entry => entry.endsWith('.variant'))
    ?.split('.')[0];

/**
 * The Hotjar event to send for a page, which Hotjar surveys target rather than
 * URLs (#13822). Only one test covers a page at a time.
 */
export function hotjarSurveyEvent({
  pathname,
  route,
  betaTestPaths,
}: {
  pathname: string;
  // The Next.js page route, e.g. /works/[workId]
  route: string;
  betaTestPaths: BetaTestPaths;
}): string | undefined {
  const cookies = getCookies();
  const valueFor = (window as WindowWithBetaTests)[BETA_TESTS_VALUE_FUNCTION];

  // No survey on kiosks, nor without the dataLayer script, as then the
  // visitor's group isn't known
  if (cookies.toggle_kioskMode || !valueFor) return undefined;

  const testId =
    previewedTestId(pathname, betaTestPaths, cookies) ??
    assignedTestId(valueFor(pathname, betaTestPaths));
  if (testId) return `beta_${testId}_variant`;

  if (SITE_SURVEY_EXCLUDED_ROUTES.includes(route)) return undefined;

  return 'site_survey';
}
