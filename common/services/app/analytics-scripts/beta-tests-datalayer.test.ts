import {
  BETA_TESTS_VALUE_FUNCTION,
  betaTestsDataLayerScript,
  WindowWithBetaTests,
} from './beta-tests-datalayer';

const testWindow = window as unknown as WindowWithBetaTests;

const tests = [
  { id: 'testOne', paths: ['/works'] },
  { id: 'testTwo', paths: ['/search/images'] },
  { id: 'homeTest', paths: ['/'] },
];

const setCookies = (cookies: Record<string, string>) => {
  document.cookie
    .split(';')
    .map(part => part.split('=')[0].trim())
    .filter(Boolean)
    .forEach(name => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    });
  Object.entries(cookies).forEach(([name, value]) => {
    document.cookie = `${name}=${value}`;
  });
};

// Runs the script as the page would, and returns the function it defines
const runScript = (embedded = tests) => {
  testWindow.dataLayer = [];

  new Function(betaTestsDataLayerScript(embedded))();
  return testWindow[BETA_TESTS_VALUE_FUNCTION] as NonNullable<
    WindowWithBetaTests[typeof BETA_TESTS_VALUE_FUNCTION]
  >;
};

const COOKIE_WITH_A_FINISHED_TEST =
  'testOne:2:variant|testTwo:1:outside|homeTest:1:control|finishedTest:1:variant';

describe('the beta tests dataLayer script', () => {
  it('uses the latest test list when given one, as an error page embeds none', () => {
    setCookies({ beta_tests: COOKIE_WITH_A_FINISHED_TEST });
    const valueFor = runScript([]);
    expect(valueFor('/works/abc123')).toBe('');
    expect(valueFor('/works/abc123', tests)).toBe('testOne.v2.variant');
  });

  it('reports the tests that cover the page, as id.vVERSION.COHORT', () => {
    setCookies({ beta_tests: COOKIE_WITH_A_FINISHED_TEST });
    const valueFor = runScript();
    expect(valueFor('/works')).toBe('testOne.v2.variant');
    expect(valueFor('/works/abc123')).toBe('testOne.v2.variant');
    expect(valueFor('/search/images')).toBe('testTwo.v1.outside');
    expect(valueFor('/')).toBe('homeTest.v1.control');
  });

  it('reports nothing on a page no test covers', () => {
    setCookies({ beta_tests: COOKIE_WITH_A_FINISHED_TEST });
    const valueFor = runScript();

    // '/' covers only the home page, and /worksabc isn't under /works
    expect(valueFor('/events')).toBe('');
    expect(valueFor('/worksabc')).toBe('');
  });

  it('pushes the value for the current page when it loads', () => {
    setCookies({ beta_tests: COOKIE_WITH_A_FINISHED_TEST });
    window.history.replaceState({}, '', '/works/abc123');
    runScript();
    expect(testWindow.dataLayer).toEqual([{ toggles: 'testOne.v2.variant' }]);
  });

  it('pushes nothing when it loads on a page no test covers', () => {
    setCookies({ beta_tests: COOKIE_WITH_A_FINISHED_TEST });
    window.history.replaceState({}, '', '/events');
    runScript();
    expect(testWindow.dataLayer).toEqual([]);
  });

  it.each(['true', 'false'])(
    'leaves out a test the browser has its own %s cookie for',
    value => {
      setCookies({
        beta_tests: COOKIE_WITH_A_FINISHED_TEST,
        toggle_testOne: value,
      });
      expect(runScript()('/works')).toBe('');
    }
  );

  it('reports a test whose own cookie the request function ignores', () => {
    setCookies({
      beta_tests: COOKIE_WITH_A_FINISHED_TEST,
      toggle_testOne: 'reset',
    });
    expect(runScript()('/works')).toBe('testOne.v2.variant');
  });

  it('reports nothing on a kiosk', () => {
    setCookies({
      beta_tests: COOKIE_WITH_A_FINISHED_TEST,
      toggle_kioskMode: 'devMode',
    });
    expect(runScript()('/works')).toBe('');
  });

  it('reports every test on a page several cover', () => {
    setCookies({ beta_tests: 'testOne:1:variant|nested:3:control' });
    testWindow.dataLayer = [];

    new Function(
      betaTestsDataLayerScript([
        { id: 'testOne', paths: ['/works'] },
        { id: 'nested', paths: ['/works/abc'] },
      ])
    )();
    expect(testWindow[BETA_TESTS_VALUE_FUNCTION]?.('/works/abc')).toBe(
      'testOne.v1.variant,nested.v3.control'
    );
  });

  it.each([
    ['no beta_tests cookie', {}],
    [
      'a list that can’t be parsed',
      { beta_tests: 'testOne:2:variant|nonsense' },
    ],
  ])('reports nothing with %s', (_, cookies) => {
    setCookies(cookies);
    expect(runScript()('/works')).toBe('');
  });

  it('keeps a path from closing the script element', () => {
    expect(
      betaTestsDataLayerScript([{ id: 'x', paths: ['/</script>'] }])
    ).not.toContain('</script>');
  });
});
