import { renderHook } from '@testing-library/react';
import { PropsWithChildren } from 'react';

import { SearchContextProvider, useSearchContext } from '.';

const mockRouter = { pathname: '/', asPath: '/' };

jest.mock('next/router', () => ({ useRouter: () => mockRouter }));

const routes = {
  imageSearch: {
    pathname: '/search/images',
    asPath: '/search/images?query=cats#abc123',
  },
  concept: { pathname: '/concepts/[conceptId]', asPath: '/concepts/gk2eca5r' },
  otherConcept: {
    pathname: '/concepts/[conceptId]',
    asPath: '/concepts/a3nqtr6m',
  },
  work: { pathname: '/works/[workId]', asPath: '/works/aegabdcp' },
};

const wrapper = ({ children }: PropsWithChildren) => (
  <SearchContextProvider>{children}</SearchContextProvider>
);

const renderAt = (route: typeof mockRouter) => {
  Object.assign(mockRouter, route);
  const hook = renderHook(() => useSearchContext().isFromImageSearch, {
    wrapper,
  });
  const navigateTo = (next: typeof mockRouter) => {
    Object.assign(mockRouter, next);
    hook.rerender();
    return hook.result.current;
  };
  return { isFromImageSearch: () => hook.result.current, navigateTo };
};

describe('SearchContextProvider isFromImageSearch', () => {
  it('is false on the first page loaded', () => {
    const { isFromImageSearch } = renderAt(routes.concept);
    expect(isFromImageSearch()).toBe(false);
  });

  it('is true after moving from image search to another page', () => {
    const { navigateTo } = renderAt(routes.imageSearch);
    expect(navigateTo(routes.concept)).toBe(true);
  });

  it('stays true when only the query string or hash changes', () => {
    const { navigateTo } = renderAt(routes.imageSearch);
    navigateTo(routes.concept);
    expect(
      navigateTo({
        pathname: routes.concept.pathname,
        asPath: `${routes.concept.asPath}?page=2#works`,
      })
    ).toBe(true);
  });

  it('stays true when moving from one concept page to another', () => {
    const { navigateTo } = renderAt(routes.imageSearch);
    navigateTo(routes.concept);
    expect(navigateTo(routes.otherConcept)).toBe(true);
  });

  it('is false once another kind of page is visited', () => {
    const { navigateTo } = renderAt(routes.imageSearch);
    navigateTo(routes.concept);
    navigateTo(routes.work);
    expect(navigateTo(routes.concept)).toBe(false);
  });
});
