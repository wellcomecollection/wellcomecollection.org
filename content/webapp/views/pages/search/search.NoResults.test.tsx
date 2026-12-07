import { renderWithTheme } from '@weco/common/test/fixtures/test-helpers';

import SearchNoResults from './search.NoResults';

describe('SearchNoResults', () => {
  const query = 'hello-query-results';

  it('matches the display query param with the results', () => {
    const { getByText } = renderWithTheme(<SearchNoResults query={query} />);
    expect(getByText(query));
    expect(() => getByText('with the filters you have selected')).toThrow();
  });

  it('displays no results with filters selected', () => {
    const { container, getByText } = renderWithTheme(
      <SearchNoResults query={query} hasFilters />
    );
    expect(getByText(query));
    expect(
      container.innerHTML.includes('with the filters you have selected')
    ).toBe(true);
  });

  it('links to the contact page by default', () => {
    const { getByRole } = renderWithTheme(<SearchNoResults query={query} />);
    expect(getByRole('link', { name: 'contact us' })).toHaveAttribute(
      'href',
      '/contact-us'
    );
  });

  it('links to the Library Enquiries email when shouldContactLibrary is set', () => {
    const { getByRole } = renderWithTheme(
      <SearchNoResults query={query} shouldContactLibrary />
    );
    expect(
      getByRole('link', { name: 'library@wellcomecollection.org' })
    ).toHaveAttribute('href', 'mailto:library@wellcomecollection.org');
  });
});
