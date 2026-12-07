import { LinkProps } from 'next/link';
import { AnchorHTMLAttributes, PropsWithChildren } from 'react';

// No `href`, because toWorkLink builds it
export type WorkLinkProps = PropsWithChildren<{
  id: string;
}> &
  Omit<LinkProps, 'href'> &
  AnchorHTMLAttributes<HTMLAnchorElement>;

export function toWorkLink(props: WorkLinkProps): LinkProps {
  const { id, ...rest } = props;

  return {
    href: {
      pathname: '/works/[workId]',
      query: { workId: id },
    },
    ...rest,
  };
}
