import { renderHook } from '@testing-library/react';

import { BETA_TESTS_VALUE_FUNCTION } from './analytics-scripts/beta-tests-datalayer';
import useBetaTestsDataLayer from './useBetaTestsDataLayer';

const mockListeners: Record<string, ((url: string) => void)[]> = {};
const mockRouter = {
  events: {
    on: (event: string, callback: (url: string) => void) => {
      mockListeners[event] = [...(mockListeners[event] ?? []), callback];
    },
    off: (event: string, callback: (url: string) => void) => {
      mockListeners[event] = (mockListeners[event] ?? []).filter(
        l => l !== callback
      );
    },
  },
};

jest.mock('next/router', () => ({ useRouter: () => mockRouter }));

type Tests = { id: string; paths: string[] }[];
type TestWindow = Window & {
  dataLayer?: unknown[];
  [BETA_TESTS_VALUE_FUNCTION]?: (
    pathname: string,
    latestTests?: Tests
  ) => string;
};
const testWindow = window as unknown as TestWindow;

const fire = (event: string, url: string) =>
  mockListeners[event]?.forEach(callback => callback(url));
const navigate = (url: string) => {
  fire('beforeHistoryChange', url);
  fire('routeChangeComplete', url);
};
const WORKS_TEST: Tests = [{ id: 'testOne', paths: ['/works'] }];

describe('useBetaTestsDataLayer', () => {
  beforeEach(() => {
    testWindow.dataLayer = [];
    // Like the script: the latest list if given, else the one it was loaded with
    testWindow[BETA_TESTS_VALUE_FUNCTION] = (pathname, latestTests) =>
      (latestTests ?? WORKS_TEST).some(test =>
        pathname.startsWith(test.paths[0])
      )
        ? 'testOne.v1.variant'
        : '';
  });

  it('sets the value for the new page on each navigation, clearing it where no test applies', () => {
    renderHook(() => useBetaTestsDataLayer(WORKS_TEST));
    navigate('/works/abc123?query=cats');
    navigate('/events');
    expect(testWindow.dataLayer).toEqual([
      { toggles: 'testOne.v1.variant' },
      { toggles: '' },
    ]);
  });

  it('pushes only when the value changes', () => {
    renderHook(() => useBetaTestsDataLayer(WORKS_TEST));
    // No test covers these, and the value was never set
    navigate('/search/images?page=2');
    navigate('/search/images?page=3');
    navigate('/works/a');
    navigate('/works/b');
    expect(testWindow.dataLayer).toEqual([{ toggles: 'testOne.v1.variant' }]);
  });

  it('reports a covered page reached from an error page, once its test paths arrive', () => {
    const { rerender } = renderHook(
      ({ paths }) => useBetaTestsDataLayer(paths),
      { initialProps: { paths: [] as Tests } }
    );
    fire('beforeHistoryChange', '/works/abc123');
    expect(testWindow.dataLayer).toEqual([]);
    rerender({ paths: WORKS_TEST });
    fire('routeChangeComplete', '/works/abc123');
    expect(testWindow.dataLayer).toEqual([{ toggles: 'testOne.v1.variant' }]);
  });

  it('clears the value even if older dataLayer messages are gone', () => {
    renderHook(() => useBetaTestsDataLayer(WORKS_TEST));
    navigate('/works/abc123');
    testWindow.dataLayer?.splice(0);
    navigate('/events');
    expect(testWindow.dataLayer).toEqual([{ toggles: '' }]);
  });

  it('starts from the value the inline script pushed on load', () => {
    testWindow.dataLayer = [{ toggles: 'testOne.v1.variant' }];
    renderHook(() => useBetaTestsDataLayer(WORKS_TEST));
    navigate('/works/other');
    expect(testWindow.dataLayer).toHaveLength(1);
  });

  it('does nothing if the inline script never ran', () => {
    delete testWindow[BETA_TESTS_VALUE_FUNCTION];
    renderHook(() => useBetaTestsDataLayer(WORKS_TEST));
    navigate('/works');
    expect(testWindow.dataLayer).toEqual([]);
  });

  it('stops listening when unmounted', () => {
    const { unmount } = renderHook(() => useBetaTestsDataLayer(WORKS_TEST));
    unmount();
    navigate('/works');
    expect(testWindow.dataLayer).toEqual([]);
  });
});
