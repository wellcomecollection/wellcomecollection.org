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

type TestWindow = Window & {
  dataLayer?: unknown[];
  [BETA_TESTS_VALUE_FUNCTION]?: (pathname: string) => string;
};
const testWindow = window as unknown as TestWindow;

const navigate = (url: string) =>
  mockListeners.beforeHistoryChange?.forEach(callback => callback(url));

describe('useBetaTestsDataLayer', () => {
  beforeEach(() => {
    testWindow.dataLayer = [];
    testWindow[BETA_TESTS_VALUE_FUNCTION] = pathname =>
      pathname.startsWith('/works') ? 'testOne.v1.variant' : '';
  });

  it('sets the value for the new page on each navigation, clearing it where no test applies', () => {
    renderHook(() => useBetaTestsDataLayer());
    navigate('/works/abc123?query=cats');
    navigate('/events');
    expect(testWindow.dataLayer).toEqual([
      { toggles: 'testOne.v1.variant' },
      { toggles: '' },
    ]);
  });

  it('does nothing if the inline script never ran', () => {
    delete testWindow[BETA_TESTS_VALUE_FUNCTION];
    renderHook(() => useBetaTestsDataLayer());
    navigate('/works');
    expect(testWindow.dataLayer).toEqual([]);
  });

  it('stops listening when unmounted', () => {
    const { unmount } = renderHook(() => useBetaTestsDataLayer());
    unmount();
    navigate('/works');
    expect(testWindow.dataLayer).toEqual([]);
  });
});
