import { FunctionComponent, useEffect } from 'react';
import styled from 'styled-components';

import { prismicPageIds } from '@weco/common/data/hardcoded-ids';
import { typography } from '@weco/common/utils/classnames';
import { Grid, GridCell } from '@weco/common/views/components/styled/Grid';
import Space from '@weco/common/views/components/styled/Space';

// Extend the Window interface to include dataLayer
declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dataLayer: Record<string, any>[] | undefined;
  }
}

type Props = {
  query?: string;
  hasFilters?: boolean;
  shouldContactLibrary?: boolean;
};

const QuerySpan = styled.span.attrs({
  className: typography('heading', 'xl', 'strong', 'sans'),
})``;

const SearchNoResults: FunctionComponent<Props> = ({
  query,
  hasFilters,
  shouldContactLibrary,
}: Props) => {
  useEffect(() => {
    if (window)
      window.dataLayer?.push({
        event: 'noSearchResults',
      });
  }, []);
  return (
    <Space $v={{ size: 'xl', properties: ['padding-top', 'padding-bottom'] }}>
      <Grid>
        <GridCell
          $sizeMap={{
            s: [12],
            m: [10],
            l: [10],
            xl: [10],
          }}
        >
          <p
            data-testid="search-no-results"
            className={typography('body', 'xl', 'regular')}
          >
            We couldn&rsquo;t find anything that matched{' '}
            {query ? <QuerySpan>{query}</QuerySpan> : 'your search'}
            {hasFilters ? ' with the filters you have selected.' : '.'}
          </p>
          <p
            className={typography('body', 'xl', 'regular')}
            style={{ maxWidth: '800px' }}
          >
            Please adjust your search terms and try again. If you think this
            search should show some results, please{' '}
            {shouldContactLibrary ? (
              <>
                email{' '}
                <a href="mailto:library@wellcomecollection.org">
                  library@wellcomecollection.org
                </a>
              </>
            ) : (
              <a href={`/${prismicPageIds.contactUs}`}>contact us</a>
            )}
            .
          </p>
        </GridCell>
      </Grid>
    </Space>
  );
};

export default SearchNoResults;
