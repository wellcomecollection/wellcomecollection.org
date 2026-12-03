import NextLink from 'next/link';
import { FunctionComponent } from 'react';

import { toWorkLink, WorkLinkProps } from '@weco/content/utils/links/work';

const WorkLink: FunctionComponent<WorkLinkProps> = ({ children, ...props }) => {
  const { id, ...rest } = props;

  // GTM tracking relies on this data-component, so flag any change to it
  // for the analyst
  return (
    <NextLink data-component="work-link" {...toWorkLink(props)} {...rest}>
      {children}
    </NextLink>
  );
};

export default WorkLink;
