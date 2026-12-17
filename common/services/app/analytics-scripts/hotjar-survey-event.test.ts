import { BetaTestPaths } from '@weco/toggles';

import {
  BETA_TESTS_VALUE_FUNCTION,
  WindowWithBetaTests,
} from './beta-tests-datalayer';
import { hotjarSurveyEvent } from './hotjar-survey-event';

const testWindow = window as unknown as WindowWithBetaTests;

const betaTestPaths: BetaTestPaths = [
  { id: 'testOne', paths: ['/works'] },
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

// Stands in for the dataLayer script, which has its own tests
const setDataLayerValue = (value: string) => {
  testWindow[BETA_TESTS_VALUE_FUNCTION] = () => value;
};

// Any route the site-wide survey isn't excluded from
const eventFor = (pathname: string, route = '/works/[workId]') =>
  hotjarSurveyEvent({ pathname, route, betaTestPaths });

describe('hotjarSurveyEvent', () => {
  beforeEach(() => {
    setCookies({});
    setDataLayerValue('');
  });

  it("gives the test's event to someone in its variant", () => {
    setDataLayerValue('testOne.v2.variant');
    expect(eventFor('/works/abc123')).toBe('beta_testOne_variant');
  });

  it('gives the site-wide event to someone in the control', () => {
    setDataLayerValue('testOne.v2.control');
    expect(eventFor('/works/abc123')).toBe('site_survey');
  });

  it('gives the site-wide event on a page no test covers', () => {
    expect(eventFor('/events')).toBe('site_survey');
  });

  it('gives no site-wide event on the pages the site-wide survey leaves out', () => {
    expect(
      eventFor('/concepts/abc123', '/concepts/[conceptId]')
    ).toBeUndefined();
    expect(
      eventFor('/works/abc123/items', '/works/[workId]/items')
    ).toBeUndefined();
    expect(
      eventFor('/works/abc123/images', '/works/[workId]/images')
    ).toBeUndefined();
    expect(eventFor('/works/abc123', '/works/[workId]')).toBe('site_survey');
  });

  it("still gives a test's event to its variant on a page the site-wide survey leaves out", () => {
    setDataLayerValue('conceptsTest.v1.variant');
    expect(eventFor('/concepts/abc123', '/concepts/[conceptId]')).toBe(
      'beta_conceptsTest_variant'
    );
  });

  it("gives no event when the dataLayer script is missing, as the visitor's group isn't known", () => {
    delete testWindow[BETA_TESTS_VALUE_FUNCTION];
    expect(eventFor('/works')).toBeUndefined();
  });

  it("gives the test's event to someone previewing its variant on a page it covers", () => {
    setCookies({ toggle_testOne: 'true' });
    expect(eventFor('/works/abc123')).toBe('beta_testOne_variant');
    expect(eventFor('/worksabc')).toBe('site_survey');
    expect(eventFor('/events')).toBe('site_survey');
  });

  it('gives the site-wide event to someone previewing the control', () => {
    setCookies({ toggle_testOne: 'false' });
    expect(eventFor('/works')).toBe('site_survey');
  });

  it('gives no event on a kiosk', () => {
    setCookies({ toggle_kioskMode: 'tenderness' });
    expect(eventFor('/events')).toBeUndefined();

    setCookies({ toggle_testOne: 'true', toggle_kioskMode: 'tenderness' });
    expect(eventFor('/works')).toBeUndefined();
  });
});
