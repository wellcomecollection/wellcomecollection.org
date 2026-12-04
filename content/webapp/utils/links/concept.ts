import { LinkProps } from '@weco/common/model/link-props';

type ConceptLinkProps = { conceptId: string };

function toConceptLink(props: ConceptLinkProps): LinkProps {
  return {
    href: {
      pathname: '/concepts/[conceptId]',
      query: {
        conceptId: props.conceptId,
      },
    },
  };
}

export { toConceptLink };
