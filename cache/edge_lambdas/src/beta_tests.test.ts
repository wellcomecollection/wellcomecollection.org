import fs from 'fs';
import path from 'path';

import {
  compiledFunction,
  functionsDir,
  Kvs,
  loadFunction,
} from './test_cloudfront_functions';

type Cookies = Record<string, { value: string }>;

type RunningTest = {
  id: string;
  version: number;
  enrolment: number;
  split: number;
  paths?: string[];
  flag?: string;
  value?: string;
};

const consented = encodeURIComponent(
  JSON.stringify({ optionalCookies: { analytics: 'accepted' } })
);
const declined = encodeURIComponent(
  JSON.stringify({ optionalCookies: { analytics: 'revoked' } })
);

const storeWith = (tests: unknown): Kvs => ({
  get: async () => tests,
});

const failingStore: Kvs = {
  get: async () => {
    throw new Error('key not found');
  },
};

const testA: RunningTest = {
  id: 'testA',
  version: 1,
  enrolment: 100,
  split: 50,
  paths: ['/works'],
};

const flagTestA: RunningTest = {
  ...testA,
  flag: 'somePhasedFlag',
  value: 'phase2',
};

function requestEvent(
  uri: string,
  cookies: Cookies,
  querystring: Record<string, { value: string }> = {}
) {
  return {
    version: '1.0',
    context: { eventType: 'viewer-request' },
    request: { method: 'GET', uri, querystring, headers: {}, cookies },
  };
}

async function runRequest(
  tests: RunningTest[] | Kvs,
  cookies: Cookies,
  uri = '/works/abc',
  toggle?: string
) {
  const kvs = Array.isArray(tests) ? storeWith(tests) : tests;
  const handler = loadFunction('beta-tests-request', { kvs });
  const querystring: Record<string, { value: string }> =
    toggle === undefined ? {} : { toggle: { value: toggle } };
  return handler(requestEvent(uri, cookies, querystring));
}

function handoff(request: { headers: Record<string, { value: string }> }) {
  return request.headers['x-wc-beta-tests']?.value;
}

function entriesOf(request: { headers: Record<string, { value: string }> }) {
  const [, , entries] = handoff(request).split(';');
  return entries;
}

describe('beta-tests-request', () => {
  it('assigns a consenting visitor and sets the flag on a covered request for the variant', async () => {
    const request = await runRequest([flagTestA], {
      CookieControl: { value: consented },
    });

    const [kind, bucket, entries] = handoff(request).split(';');
    expect(kind).toBe('set');
    expect(Number(bucket)).toBeGreaterThanOrEqual(0);
    expect(Number(bucket)).toBeLessThan(10000);
    expect(entries).toMatch(/^testA:1:(variant|control)$/);
    const isVariant = entries.endsWith('variant');
    expect(request.cookies.toggle_somePhasedFlag?.value).toBe(
      isVariant ? 'phase2' : undefined
    );
    expect(request.cookies.toggle_testA).toBeUndefined();
  });

  it('records the assignment but leaves the cache key alone on a page the test does not cover', async () => {
    const request = await runRequest(
      [testA],
      { CookieControl: { value: consented }, beta_bucket: { value: '42' } },
      '/stories/abc'
    );

    expect(handoff(request)).toMatch(/^set;42;testA:1:(variant|control)$/);
    expect(request.cookies.toggle_testA).toBeUndefined();
  });

  it('matches whole path segments', async () => {
    const request = await runRequest(
      [testA],
      { CookieControl: { value: consented }, beta_bucket: { value: '42' } },
      '/worksheets'
    );

    expect(request.cookies.toggle_testA).toBeUndefined();
  });

  it('covers client-side navigation through /_next/data', async () => {
    const homepageTest = { ...flagTestA, split: 100, paths: ['/'] };
    const covered = await runRequest(
      [{ ...flagTestA, split: 100 }],
      { CookieControl: { value: consented } },
      '/_next/data/build123/works/abc.json'
    );
    const homepage = await runRequest(
      [homepageTest],
      { CookieControl: { value: consented } },
      '/_next/data/build123/index.json'
    );

    expect(covered.cookies.toggle_somePhasedFlag).toBeDefined();
    expect(homepage.cookies.toggle_somePhasedFlag).toBeDefined();
  });

  it('gives the same visitor the same cohort on every request', async () => {
    const cookies = {
      CookieControl: { value: consented },
      beta_bucket: { value: '1234' },
    };
    const first = await runRequest([testA], { ...cookies });
    const second = await runRequest([testA], { ...cookies });

    expect(entriesOf(second)).toBe(entriesOf(first));
  });

  it('keeps a stored variant or control entry whatever the version', async () => {
    const request = await runRequest(
      [{ ...flagTestA, version: 3, enrolment: 0 }],
      {
        CookieControl: { value: consented },
        beta_bucket: { value: '1' },
        beta_tests: { value: 'testA:1:variant' },
      }
    );

    expect(entriesOf(request)).toBe('testA:1:variant');
    expect(request.cookies.toggle_somePhasedFlag.value).toBe('phase2');
  });

  it('keeps an outside entry made under the current version', async () => {
    const request = await runRequest([{ ...testA, version: 2 }], {
      CookieControl: { value: consented },
      beta_bucket: { value: '1' },
      beta_tests: { value: 'testA:2:outside' },
    });

    expect(entriesOf(request)).toBe('testA:2:outside');
    expect(request.cookies.toggle_testA).toBeUndefined();
  });

  it('assigns an outside entry again when the version changes', async () => {
    const request = await runRequest([{ ...testA, version: 2 }], {
      CookieControl: { value: consented },
      beta_bucket: { value: '1' },
      beta_tests: { value: 'testA:1:outside' },
    });

    expect(entriesOf(request)).toMatch(/^testA:2:(variant|control)$/);
  });

  it('drops entries for tests that are no longer running', async () => {
    const request = await runRequest([testA], {
      CookieControl: { value: consented },
      beta_bucket: { value: '1' },
      beta_tests: { value: 'finished:1:variant|testA:1:control' },
    });

    expect(entriesOf(request)).toBe('testA:1:control');
  });

  it('leaves a staff preview alone and does not record it', async () => {
    const request = await runRequest([testA], {
      CookieControl: { value: consented },
      beta_bucket: { value: '1' },
      toggle_testA: { value: 'false' },
    });

    expect(request.cookies.toggle_testA.value).toBe('false');
    expect(entriesOf(request)).toBe('');
  });

  it('removes a stray test cookie for a visitor outside the test', async () => {
    const request = await runRequest([{ ...testA, enrolment: 0 }], {
      CookieControl: { value: consented },
      toggle_testA: { value: 'junk' },
    });

    expect(entriesOf(request)).toBe('testA:1:outside');
    expect(request.cookies.toggle_testA).toBeUndefined();
  });

  it('removes a stray test cookie for a visitor in the test', async () => {
    const request = await runRequest([{ ...flagTestA, split: 100 }], {
      CookieControl: { value: consented },
      toggle_testA: { value: 'junk' },
    });

    expect(request.cookies.toggle_testA).toBeUndefined();
    expect(request.cookies.toggle_somePhasedFlag.value).toBe('phase2');
  });

  it("sets the flag's value for visitors in the variant", async () => {
    const flagTest = {
      ...testA,
      split: 100,
      flag: 'somePhasedFlag',
      value: 'phase2',
    };
    const request = await runRequest([flagTest], {
      CookieControl: { value: consented },
    });

    expect(request.cookies.toggle_testA).toBeUndefined();
    expect(request.cookies.toggle_somePhasedFlag.value).toBe('phase2');
  });

  it('does not set the flag for visitors in the control', async () => {
    const flagTest = {
      ...testA,
      split: 0,
      flag: 'somePhasedFlag',
      value: 'phase2',
    };
    const request = await runRequest([flagTest], {
      CookieControl: { value: consented },
    });

    expect(request.cookies.toggle_testA).toBeUndefined();
    expect(request.cookies.toggle_somePhasedFlag).toBeUndefined();
  });

  describe("a personal choice for the test's flag", () => {
    const choice = { toggle_somePhasedFlag: { value: 'phase3' } };

    it.each([
      ['variant', 100],
      ['control', 0],
    ])(
      'keeps the choice and leaves out a visitor who would be in the %s',
      async (_, split) => {
        const request = await runRequest([{ ...flagTestA, split }], {
          CookieControl: { value: consented },
          ...choice,
        });

        expect(request.cookies.toggle_somePhasedFlag.value).toBe('phase3');
        expect(entriesOf(request)).toBe('');
      }
    );

    it('removes a stray test cookie, but leaves a preview to win', async () => {
      const stray = await runRequest([{ ...flagTestA, split: 100 }], {
        CookieControl: { value: consented },
        toggle_testA: { value: 'junk' },
        ...choice,
      });
      const preview = await runRequest([flagTestA], {
        CookieControl: { value: consented },
        toggle_testA: { value: 'true' },
        ...choice,
      });

      expect(stray.cookies.toggle_testA).toBeUndefined();
      expect(stray.cookies.toggle_somePhasedFlag.value).toBe('phase3');
      expect(preview.cookies.toggle_testA.value).toBe('true');
      expect(preview.cookies.toggle_somePhasedFlag.value).toBe('phase2');
    });

    it('leaves tests on other flags alone', async () => {
      const otherTest = {
        ...testA,
        id: 'testB',
        split: 100,
        flag: 'otherFlag',
        value: 'true',
      };
      const request = await runRequest(
        [{ ...flagTestA, split: 100 }, otherTest],
        { CookieControl: { value: consented }, ...choice }
      );

      expect(entriesOf(request)).toBe('testB:1:variant');
      expect(request.cookies.toggle_otherFlag.value).toBe('true');
      expect(request.cookies.toggle_somePhasedFlag.value).toBe('phase3');
    });

    it('drops a stored entry, which comes back the same once the choice goes', async () => {
      const cookies = {
        CookieControl: { value: consented },
        beta_bucket: { value: '1' },
      };
      const before = await runRequest([flagTestA], cookies);
      const during = await runRequest([flagTestA], {
        ...cookies,
        beta_tests: { value: entriesOf(before) },
        ...choice,
      });
      const after = await runRequest([flagTestA], cookies);

      expect(entriesOf(during)).toBe('');
      expect(entriesOf(after)).toBe(entriesOf(before));
    });
  });

  describe('a ?toggle= link on the request', () => {
    // A new object each time, as the function changes the request's cookies
    const consentedVisitor = () => ({ CookieControl: { value: consented } });

    it('previews the variant on the page the link opens', async () => {
      const request = await runRequest(
        [{ ...flagTestA, split: 0 }],
        consentedVisitor(),
        '/works/abc',
        'testA'
      );

      expect(request.cookies.toggle_somePhasedFlag.value).toBe('phase2');
      expect(entriesOf(request)).toBe('');
    });

    it('previews the control without setting the flag', async () => {
      const request = await runRequest(
        [{ ...flagTestA, split: 100 }],
        consentedVisitor(),
        '/works/abc',
        'testA:false'
      );

      expect(request.cookies.toggle_somePhasedFlag).toBeUndefined();
      expect(entriesOf(request)).toBe('');
    });

    it("treats a link for the flag as the visitor's own choice", async () => {
      const request = await runRequest(
        [{ ...flagTestA, split: 100 }],
        consentedVisitor(),
        '/works/abc',
        'otherFlag,somePhasedFlag:phase3'
      );

      expect(request.cookies.toggle_somePhasedFlag).toBeUndefined();
      expect(entriesOf(request)).toBe('');
    });

    it('reads commas and colons that arrive encoded', async () => {
      const request = await runRequest(
        [{ ...flagTestA, split: 100 }],
        consentedVisitor(),
        '/works/abc',
        'otherFlag%2CsomePhasedFlag%3Aphase3'
      );

      expect(entriesOf(request)).toBe('');
    });

    it('lets a reset link clear a preview cookie, so the visitor is assigned', async () => {
      const request = await runRequest(
        [{ ...flagTestA, split: 100 }],
        { ...consentedVisitor(), toggle_testA: { value: 'true' } },
        '/works/abc',
        'testA:reset'
      );

      expect(entriesOf(request)).toBe('testA:1:variant');
      expect(request.cookies.toggle_testA).toBeUndefined();
    });

    it('leaves out staff who turn on betaTestsExempt with a link', async () => {
      const request = await runRequest(
        [flagTestA],
        consentedVisitor(),
        '/works/abc',
        'betaTestsExempt'
      );

      expect(handoff(request)).toBe('clear');
    });

    it('leaves a visitor out on the page where a link resets the flag', async () => {
      const request = await runRequest(
        [{ ...flagTestA, split: 100 }],
        { ...consentedVisitor(), toggle_somePhasedFlag: { value: 'phase3' } },
        '/works/abc',
        'somePhasedFlag:reset'
      );

      expect(request.cookies.toggle_somePhasedFlag.value).toBe('phase3');
      expect(entriesOf(request)).toBe('');
    });

    it('ignores link values the webapp would reject', async () => {
      const exempt = await runRequest(
        [{ ...flagTestA, split: 100 }],
        { ...consentedVisitor(), toggle_betaTestsExempt: { value: 'true' } },
        '/works/abc',
        'betaTestsExempt:false'
      );
      const preview = await runRequest(
        [{ ...flagTestA, split: 0 }],
        { ...consentedVisitor(), toggle_testA: { value: 'true' } },
        '/works/abc',
        'testA:junk'
      );

      expect(handoff(exempt)).toBe('clear');
      expect(preview.cookies.toggle_somePhasedFlag.value).toBe('phase2');
      expect(entriesOf(preview)).toBe('');
    });

    it('ignores a link it cannot decode', async () => {
      const request = await runRequest(
        [{ ...flagTestA, split: 100 }],
        consentedVisitor(),
        '/works/abc',
        'testA%'
      );

      expect(entriesOf(request)).toBe('testA:1:variant');
    });
  });

  describe('previews of a test with a flag', () => {
    const flagTest = { ...testA, flag: 'somePhasedFlag', value: 'phase2' };
    const preview = (value: string) => ({ toggle_testA: { value } });

    it("set the flag's value for a variant preview", async () => {
      const visitors: Cookies[] = [
        { CookieControl: { value: consented }, ...preview('true') },
        {
          CookieControl: { value: consented },
          toggle_betaTestsExempt: { value: 'true' },
          ...preview('true'),
        },
        { CookieControl: { value: declined }, ...preview('true') },
      ];
      for (const cookies of visitors) {
        const request = await runRequest([flagTest], cookies);
        expect(request.cookies.toggle_somePhasedFlag.value).toBe('phase2');
      }
    });

    it('record no assignment', async () => {
      const request = await runRequest([flagTest], {
        CookieControl: { value: consented },
        ...preview('true'),
      });

      expect(entriesOf(request)).toBe('');
    });

    it('leave the flag alone on a page the test does not cover', async () => {
      const request = await runRequest(
        [flagTest],
        { CookieControl: { value: consented }, ...preview('true') },
        '/stories/abc'
      );

      expect(request.cookies.toggle_somePhasedFlag).toBeUndefined();
    });

    it('leave the flag alone for a control preview', async () => {
      const request = await runRequest([flagTest], {
        CookieControl: { value: declined },
        ...preview('false'),
      });

      expect(request.cookies.toggle_somePhasedFlag).toBeUndefined();
    });
  });

  it('does not assign visitors who have not consented, and asks for their cookies to be cleared', async () => {
    const visitors: Cookies[] = [
      {},
      { CookieControl: { value: declined } },
      { CookieControl: { value: '%7Bnot json' } },
    ];
    for (const cookies of visitors) {
      const request = await runRequest([testA], cookies);
      expect(handoff(request)).toBe('clear');
      expect(request.cookies.toggle_testA).toBeUndefined();
    }
  });

  it('asks for cookies to be cleared when no test is running', async () => {
    const request = await runRequest([], {
      CookieControl: { value: consented },
    });

    expect(handoff(request)).toBe('clear');
  });

  it('leaves out staff who have turned on betaTestsExempt, and keeps the toggle on the request, where it joins the cache key like any other toggle', async () => {
    const request = await runRequest([testA], {
      CookieControl: { value: consented },
      beta_tests: { value: 'testA:1:variant' },
      toggle_betaTestsExempt: { value: 'true' },
    });

    expect(handoff(request)).toBe('clear');
    expect(request.cookies.toggle_testA).toBeUndefined();

    // The server reads it too, so the toggle widget shows it as on
    expect(request.cookies.toggle_betaTestsExempt.value).toBe('true');
  });

  it('still lets exempt staff preview a version', async () => {
    const request = await runRequest([testA], {
      CookieControl: { value: consented },
      toggle_betaTestsExempt: { value: 'true' },
      toggle_testA: { value: 'true' },
    });

    expect(handoff(request)).toBe('clear');
    expect(request.cookies.toggle_testA.value).toBe('true');
  });

  it('assigns as normal when betaTestsExempt has any other value', async () => {
    const request = await runRequest([testA], {
      CookieControl: { value: consented },
      toggle_betaTestsExempt: { value: 'false' },
    });

    expect(entriesOf(request)).toMatch(/^testA:1:/);
    expect(request.cookies.toggle_betaTestsExempt.value).toBe('false');
  });

  it('leaves kiosks out of every test', async () => {
    const request = await runRequest([testA], {
      CookieControl: { value: consented },
      toggle_kioskMode: { value: 'RR-iPad1' },
    });

    expect(handoff(request)).toBeUndefined();
    expect(request.cookies.toggle_testA).toBeUndefined();
  });

  it('rebuilds an unreadable list and replaces an invalid bucket', async () => {
    const request = await runRequest([testA], {
      CookieControl: { value: consented },
      beta_bucket: { value: '99999' },
      beta_tests: { value: 'testA:1:variant|not an entry' },
    });

    const [, bucket, entries] = handoff(request).split(';');
    expect(Number(bucket)).toBeLessThan(10000);
    expect(entries).toMatch(/^testA:1:(variant|control)$/);
  });

  it('ignores malformed tests in the store', async () => {
    const request = await runRequest([testA, { id: 'broken' } as RunningTest], {
      CookieControl: { value: consented },
    });

    expect(entriesOf(request)).toMatch(/^testA:1:/);
  });

  it('leaves the request unchanged when the store cannot be read', async () => {
    for (const kvs of [failingStore, storeWith('not a list')]) {
      const request = await runRequest(kvs, {
        CookieControl: { value: consented },
        beta_tests: { value: 'testA:1:variant' },
      });
      expect(handoff(request)).toBeUndefined();
      expect(request.cookies.toggle_testA).toBeUndefined();
    }
  });

  it('removes a hand-off header the visitor sent, whichever way it returns', async () => {
    const forged = { value: 'set;9999;forged:1:variant' };
    const consentedCookies = { CookieControl: { value: consented } };
    const cases: [RunningTest[] | Kvs, Cookies][] = [
      [[testA], { ...consentedCookies, toggle_kioskMode: { value: 'x' } }],
      [failingStore, consentedCookies],
    ];

    for (const [tests, cookies] of cases) {
      const kvs = Array.isArray(tests) ? storeWith(tests) : tests;
      const handler = loadFunction('beta-tests-request', { kvs });
      const event = requestEvent('/works', cookies);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (event.request.headers as any)['x-wc-beta-tests'] = forged;

      expect(handoff(await handler(event))).toBeUndefined();
    }
  });

  it('passes its own version to the response function, whatever the visitor sent', async () => {
    const consentedCookies = { CookieControl: { value: consented } };
    const cases: [RunningTest[] | Kvs, Cookies][] = [
      [[testA], consentedCookies],
      [[testA], { ...consentedCookies, toggle_kioskMode: { value: 'x' } }],
      [failingStore, consentedCookies],
      [[testA], {}],
    ];

    for (const [tests, cookies] of cases) {
      const kvs = Array.isArray(tests) ? storeWith(tests) : tests;
      const handler = loadFunction('beta-tests-request', {
        kvs,
        version: 'abc',
      });
      const event = requestEvent('/works', cookies);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (event.request.headers as any)['x-wc-beta-tests-request-version'] = {
        value: 'forged',
      };

      const request = await handler(event);
      expect(request.headers['x-wc-beta-tests-request-version'].value).toBe(
        'abc'
      );
    }
  });

  it('returns the request when anything else goes wrong', async () => {
    const handler = loadFunction('beta-tests-request', {
      kvs: storeWith([testA]),
    });
    const event = requestEvent('/works', {});
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (event.request as any).cookies = null;

    expect(await handler(event)).toBe(event.request);
  });

  describe('across many visitors', () => {
    async function cohorts(test: RunningTest) {
      const handler = loadFunction('beta-tests-request', {
        kvs: storeWith([test]),
      });
      const result: string[] = [];
      for (let bucket = 0; bucket < 10000; bucket++) {
        const request = await handler(
          requestEvent('/works', {
            CookieControl: { value: consented },
            beta_bucket: { value: String(bucket) },
          })
        );
        result.push(entriesOf(request).split(':')[2]);
      }
      return result;
    }

    const share = (values: string[], cohort: string) =>
      values.filter(value => value === cohort).length / values.length;

    it('gives each cohort the share its definition sets', async () => {
      const result = await cohorts({ ...testA, enrolment: 50, split: 20 });

      expect(share(result, 'outside')).toBeCloseTo(0.5, 1);
      expect(share(result, 'variant')).toBeCloseTo(0.1, 1);
      expect(share(result, 'control')).toBeCloseTo(0.4, 1);
    });

    it('selects visitors for two tests with the same percentages independently', async () => {
      const first = await cohorts({ ...testA, id: 'first', split: 20 });
      const second = await cohorts({ ...testA, id: 'second', split: 20 });
      const inBoth = first.filter(
        (cohort, i) => cohort === 'variant' && second[i] === 'variant'
      ).length;

      // With independent draws at 20% each, about 4% of visitors are in both variants
      expect(inBoth / first.length).toBeCloseTo(0.04, 1);
    });
  });
});

describe('beta-tests-response', () => {
  function responseEvent(
    handoffValue: string | undefined,
    requestCookies: Cookies = {},
    requestHeaders: Record<string, { value: string }> = {}
  ) {
    return {
      version: '1.0',
      context: { eventType: 'viewer-response' },
      request: {
        method: 'GET',
        uri: '/works',
        querystring: {},
        headers: handoffValue
          ? { ...requestHeaders, 'x-wc-beta-tests': { value: handoffValue } }
          : requestHeaders,
        cookies: requestCookies,
      },
      response: { statusCode: 200, headers: {}, cookies: {} },
    };
  }

  it('stores the bucket and assignments for six months, host-only', () => {
    const handler = loadFunction('beta-tests-response', { version: 'abc' });
    const response = handler(responseEvent('set;42;testA:1:variant'));

    expect(response.headers['x-wc-beta-tests-version'].value).toBe('abc');
    expect(response.cookies.beta_bucket).toEqual({
      value: '42',
      attributes: 'Path=/; Max-Age=15724800; Secure; SameSite=Lax',
    });
    expect(response.cookies.beta_tests.value).toBe('testA:1:variant');
  });

  it("shows the request function's version next to its own", () => {
    const handler = loadFunction('beta-tests-response', { version: 'abc' });
    const response = handler(
      responseEvent(
        undefined,
        {},
        {
          'x-wc-beta-tests-request-version': { value: 'def' },
        }
      )
    );

    expect(response.headers['x-wc-beta-tests-version'].value).toBe('abc');
    expect(response.headers['x-wc-beta-tests-request-version'].value).toBe(
      'def'
    );
  });

  it('shows no request version when the request function did not run', () => {
    const handler = loadFunction('beta-tests-response');
    const response = handler(responseEvent(undefined));

    expect(response.headers['x-wc-beta-tests-request-version']).toBeUndefined();
  });

  it('sets the cookie domain where one is configured', () => {
    const handler = loadFunction('beta-tests-response', {
      cookieDomain: '.wellcomecollection.org',
    });
    const response = handler(responseEvent('set;42;testA:1:variant'));

    expect(response.cookies.beta_tests.attributes).toContain(
      'Domain=.wellcomecollection.org'
    );
  });

  it('removes the list when the visitor has no assignments left', () => {
    const handler = loadFunction('beta-tests-response');
    const response = handler(
      responseEvent('set;42;', { beta_tests: { value: 'old:1:variant' } })
    );

    expect(response.cookies.beta_bucket.value).toBe('42');
    expect(response.cookies.beta_tests.attributes).toContain('Max-Age=0');
  });

  it("clears the visitor's cookies when asked to", () => {
    const handler = loadFunction('beta-tests-response');
    const response = handler(
      responseEvent('clear', {
        beta_bucket: { value: '42' },
        beta_tests: { value: 'testA:1:variant' },
      })
    );

    expect(response.cookies.beta_bucket.attributes).toContain('Max-Age=0');
    expect(response.cookies.beta_tests.attributes).toContain('Max-Age=0');
  });

  it('sets no cookies when there is nothing to clear or no hand-off', () => {
    const handler = loadFunction('beta-tests-response');

    expect(handler(responseEvent('clear')).cookies).toEqual({});
    expect(handler(responseEvent(undefined)).cookies).toEqual({});
  });
});

describe('compiled output', () => {
  it.each(['beta-tests-request', 'beta-tests-response'])(
    '%s fits the 10 KB CloudFront Functions limit',
    name => {
      const source = compiledFunction(name, {
        version: 'a'.repeat(12),
        cookieDomain: '.wellcomecollection.org',
      });
      expect(Buffer.byteLength(source)).toBeLessThan(10 * 1024);
    }
  );

  // cloudfront-js-2.0 has no module system beyond its own imports, and lacks
  // the ES2018+ features TypeScript would otherwise compile to helpers for
  it.each(['beta-tests-request', 'beta-tests-response'])(
    '%s uses only what the runtime supports',
    name => {
      const source = compiledFunction(name);
      for (const unsupported of [
        /^export /m,
        /\brequire\(/,
        /\b__\w+\(/,
        /Object\.assign/,
        /\?\./,
        /\?\?/,
        /\.\.\./,
        /\.flat(Map)?\(/,
      ]) {
        expect(source).not.toMatch(unsupported);
      }
      const imports = source.match(/^import .*$/gm) || [];
      for (const line of imports) {
        expect(line).toMatch(/from '(cloudfront|crypto)';$/);
      }
    }
  );
});

// The same events CI passes to `aws cloudfront test-function` before publishing
describe('sample events', () => {
  const eventsDir = path.join(functionsDir, 'test-events');
  const events = fs
    .readdirSync(eventsDir)
    .filter(name => name.endsWith('.json'));

  // The deploy checks the same .expect text in test-function's output
  function expectSampleOutput(name: string, output: unknown) {
    const expectFile = path.join(eventsDir, name.replace(/\.json$/, '.expect'));
    if (!fs.existsSync(expectFile)) return;
    const lines = fs
      .readFileSync(expectFile, 'utf-8')
      .split('\n')
      .filter(Boolean);
    for (const wanted of lines) {
      expect(JSON.stringify(output)).toContain(wanted);
    }
  }
  const canary = storeWith([
    { id: 'betaTestsCanary', version: 1, enrolment: 100, split: 50, paths: [] },
  ]);

  it.each(events.filter(name => name.startsWith('request-')))(
    '%s returns a request',
    async name => {
      const handler = loadFunction('beta-tests-request', { kvs: canary });
      const event = JSON.parse(
        fs.readFileSync(path.join(eventsDir, name), 'utf-8')
      );
      const result = await handler(event);
      expect(result.uri).toBe(event.request.uri);
      expectSampleOutput(name, result);
    }
  );

  it.each(events.filter(name => name.startsWith('response-')))(
    '%s returns a response',
    name => {
      const handler = loadFunction('beta-tests-response');
      const event = JSON.parse(
        fs.readFileSync(path.join(eventsDir, name), 'utf-8')
      );
      const output = handler(event);
      expect(output.statusCode).toBe(200);
      expectSampleOutput(name, output);
    }
  );
});
