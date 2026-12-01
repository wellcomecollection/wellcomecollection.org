import { BetaTestPaths } from '@weco/toggles';

// The global the inline script defines, so a client-side navigation can work
// out the value again for the new page (see useBetaTestsDataLayer)
export const BETA_TESTS_VALUE_FUNCTION = 'wcBetaTestsValue';

/**
 * Inline script that sets the `toggles` dataLayer value GA reports tests by,
 * as `id.vVERSION.COHORT` for each test the visitor is in that covers the
 * page. It runs in the browser because the page is cached and shared by
 * visitors in different cohorts, so the value can't be rendered into it.
 *
 * It reads the `beta_tests` cookie the beta test functions set
 * (cache/edge_lambdas/cloudfront_functions) and matches paths the way they do.
 * A test the browser holds its own `toggle_ID` cookie for is a staff preview,
 * and is left out. GA limits a parameter value to 100 characters, and `yarn
 * startTest` keeps the tests on any one page within it. Plain ES5, as it
 * isn't compiled.
 */
export function betaTestsDataLayerScript(tests: BetaTestPaths): string {
  // Escaped so a path can't close the script element
  const testsJson = JSON.stringify(tests).replace(/</g, '\\u003c');
  return `
window.${BETA_TESTS_VALUE_FUNCTION} = function (pathname) {
  try {
    var tests = ${testsJson};
    var cookies = {};
    document.cookie.split(';').forEach(function (part) {
      var at = part.indexOf('=');
      if (at > 0) cookies[part.slice(0, at).trim()] = part.slice(at + 1).trim();
    });
    if (!cookies.beta_tests) return '';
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
        return (
          test &&
          !(('toggle_' + fields[0]) in cookies) &&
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
