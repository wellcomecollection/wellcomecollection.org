import { BetaTestPaths } from '@weco/toggles';

// Defined by the inline script, for useBetaTestsDataLayer to call on navigation
export const BETA_TESTS_VALUE_FUNCTION = 'wcBetaTestsValue';

export type WindowWithBetaTests = Window & {
  dataLayer?: unknown[];
  [BETA_TESTS_VALUE_FUNCTION]?: (
    pathname: string,
    latestTests?: BetaTestPaths
  ) => string;
};

// Sets the `toggles` dataLayer value in the browser, as cached pages are shared
// across cohorts. Plain ES5, as it isn't compiled; see the toggles README.
// hotjar-survey-event.ts repeats its page rule and value format, so change
// them together.
export function betaTestsDataLayerScript(tests: BetaTestPaths): string {
  // Escaped so a path can't close the script element
  const testsJson = JSON.stringify(tests).replace(/</g, '\\u003c');
  return `
// latestTests replaces the list from the first page, which may have had none
window.${BETA_TESTS_VALUE_FUNCTION} = function (pathname, latestTests) {
  try {
    var tests = latestTests || ${testsJson};
    var cookies = {};
    document.cookie.split(';').forEach(function (part) {
      var at = part.indexOf('=');
      if (at > 0) cookies[part.slice(0, at).trim()] = part.slice(at + 1).trim();
    });
    // The request function leaves kiosks out of every test
    if (!cookies.beta_tests || cookies.toggle_kioskMode) return '';
    var entries = decodeURIComponent(cookies.beta_tests).split('|');
    // A list that can't be parsed is ignored whole, as the functions do
    var valid = entries.every(function (entry) {
      return /^[A-Za-z0-9_-]+:[0-9]+:(variant|control|outside)$/.test(entry);
    });
    if (!valid) return '';
    return entries
      .map(function (entry) { return entry.split(':'); })
      .filter(function (fields) {
        var test = tests.filter(function (t) { return t.id === fields[0]; })[0];
        // A staff preview, by the same rule as the request function
        var personal = cookies['toggle_' + fields[0]];
        return (
          test &&
          personal !== 'true' &&
          personal !== 'false' &&
          // Same rule as covers() in beta-tests-request.ts: the path itself or
          // anything below it, so '/' matches the home page only
          test.paths.some(function (path) {
            return pathname === path || pathname.indexOf(path + '/') === 0;
          })
        );
      })
      .map(function (fields) {
        return fields[0] + '.v' + fields[1] + '.' + fields[2];
      })
      .join(',');
  } catch (error) {
    return '';
  }
};
(function () {
  var value = window.${BETA_TESTS_VALUE_FUNCTION}(window.location.pathname);
  if (value) window.dataLayer.push({ toggles: value });
})();
`;
}
