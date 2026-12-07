import NextLink from 'next/link';
import { FunctionComponent } from 'react';

import { LinkFrom } from '@weco/common/utils/routes';
import {
  ArchiveCategoryLinkProps,
  toArchiveCategoryLink,
} from '@weco/content/utils/links/archive-category';

const ArchiveCategoryLink: FunctionComponent<
  LinkFrom<ArchiveCategoryLinkProps>
> = ({ children, slug, ...props }) => {
  // GTM tracking relies on this data-component, so flag any change to it
  // for the analyst
  return (
    <NextLink
      data-component="archive-category-link"
      {...toArchiveCategoryLink({ slug })}
      {...props}
    >
      {children}
    </NextLink>
  );
};

export default ArchiveCategoryLink;
