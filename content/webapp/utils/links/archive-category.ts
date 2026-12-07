import { LinkProps } from '@weco/common/model/link-props';

// Takes the category's slug (its lowercased ID, see ArchiveCategory) rather
// than the raw API ID, so only a category we've looked up in the archive
// category list gets a link
export type ArchiveCategoryLinkProps = { slug: string };

// Unlike toConceptLink and toWorkLink this uses the real path rather than the route
// pattern plus a query. The category page also passes it to PageLayout as its
// `url`, which is turned straight into the canonical URL, where
// `/collections/archives/[id]?id=pp` would be wrong.
export function toArchiveCategoryLink({
  slug,
}: ArchiveCategoryLinkProps): LinkProps {
  return {
    href: {
      pathname: `/collections/archives/${slug}`,
    },
  };
}
