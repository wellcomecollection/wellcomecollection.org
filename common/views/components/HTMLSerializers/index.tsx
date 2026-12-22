// eslint-data-component: intentionally omitted
import * as prismic from '@prismicio/client';
import { JSXFunctionSerializer } from '@prismicio/react';
import { Children, Fragment, isValidElement, ReactNode } from 'react';
import styled from 'styled-components';

import {
  accessible,
  audioDescribed,
  bslSquare,
  IconSvg,
  inductionLoop,
} from '@weco/common/icons';
import linkResolver from '@weco/common/services/prismic/link-resolver';
import { dasherize } from '@weco/common/utils/grammar';
import { getMimeTypeFromExtension } from '@weco/common/utils/mime';
import ConditionalWrapper from '@weco/common/views/components/ConditionalWrapper';
import DownloadLink from '@weco/common/views/components/DownloadLink';
import FeaturedWorkLink from '@weco/common/views/components/FeaturedWorkLink';
import Icon from '@weco/common/views/components/Icon';

const DocumentType = styled.span`
  color: ${props => props.theme.color('neutral.600')};
`;

export const defaultSerializer: JSXFunctionSerializer = (
  type,
  element,
  content,
  children,
  key
) => {
  switch (element.type) {
    case prismic.RichTextNodeType.heading1:
      return <h1 key={key}>{children}</h1>;
    case prismic.RichTextNodeType.heading2:
      return (
        <h2 key={key} id={dasherize(element.text)}>
          {children}
        </h2>
      );
    case prismic.RichTextNodeType.heading3:
      return (
        <h3 key={key} id={dasherize(element.text)}>
          {children}
        </h3>
      );
    case prismic.RichTextNodeType.heading4:
      return <h4 key={key}>{children}</h4>;
    case prismic.RichTextNodeType.heading5:
      return <h5 key={key}>{children}</h5>;
    case prismic.RichTextNodeType.heading6:
      return <h6 key={key}>{children}</h6>;
    case prismic.RichTextNodeType.paragraph:
      return <p key={key}>{children}</p>;
    case prismic.RichTextNodeType.preformatted:
      return <pre key={key}>{children}</pre>;
    case prismic.RichTextNodeType.strong:
      return <strong key={key}>{children}</strong>;
    case prismic.RichTextNodeType.em:
      return <em key={key}>{children}</em>;
    case prismic.RichTextNodeType.listItem:
      return <li key={key}>{children}</li>;
    case prismic.RichTextNodeType.oListItem:
      return <li key={key}>{children}</li>;
    case prismic.RichTextNodeType.list:
      return <ul key={key}>{children}</ul>;
    case prismic.RichTextNodeType.oList:
      return <ol key={key}>{children}</ol>;
    case prismic.RichTextNodeType.image: {
      const url = element.linkTo
        ? prismic.asLink(element.linkTo, { linkResolver })
        : null;
      const linkTarget =
        element.linkTo && 'target' in element.linkTo
          ? element.linkTo.target
          : undefined;
      const linkRel = linkTarget ? 'noopener' : undefined;
      const wrapperClassList = ['block-img'];
      const img = <img src={element.url} alt={element.alt || ''} />;

      // Note: none of our custom types allow image insertion in rich text fields,
      // so the linkTo branch is never reached in practice. If that changes,
      // withExternalLinkStripping does not cover this case (it only intercepts
      // hyperlink nodes), so external link stripping in kiosk mode would need
      // to be added here too.
      return (
        <p key={key} className={wrapperClassList.join(' ')}>
          {url ? (
            <a target={linkTarget} rel={linkRel} href={url}>
              {img}
            </a>
          ) : (
            img
          )}
        </p>
      );
    }

    case prismic.RichTextNodeType.embed:
      return (
        <div
          key={key}
          data-oembed={element.oembed.embed_url}
          data-oembed-type={element.oembed.type}
          data-oembed-provider={element.oembed.provider_name}
        >
          {element.oembed.html}
        </div>
      );
    case prismic.RichTextNodeType.hyperlink: {
      const target =
        'target' in element.data ? element.data.target || undefined : undefined;
      const rel = target ? 'noopener' : undefined;
      const linkUrl = prismic.asLink(element.data, { linkResolver }) || '';
      const isDocument =
        'kind' in element.data ? element.data.kind === 'document' : false;

      const documentSize =
        isDocument && 'size' in element.data
          ? Math.round(parseInt(element.data.size) / 1000)
          : '';

      const isInPage = linkUrl.match(/^https:\/\/(#.*)/i);
      const hashLink = isInPage && isInPage[1];
      const isWorkLink = linkUrl.match(
        /^https:\/\/wellcomecollection.org\/works/i
      );

      const fileExtension = linkUrl.match(/\.[0-9a-z]+$/i);

      const documentType =
        fileExtension && fileExtension[0].substring(1).toUpperCase();

      if (isWorkLink) {
        return (
          <FeaturedWorkLink className="link-reset" link={linkUrl}>
            {children}
            <span className="visually-hidden">(view in catalogue)</span>
          </FeaturedWorkLink>
        );
      }

      if (hashLink) {
        return (
          <a key={key} target={target} rel={rel} href={hashLink}>
            {children}
          </a>
        );
      }

      if (isDocument) {
        return (
          <DownloadLink
            href={linkUrl}
            format={
              fileExtension
                ? getMimeTypeFromExtension(
                    fileExtension && fileExtension[0].substring(1)
                  )
                : undefined
            }
          >
            {children}{' '}
            <span style={{ whiteSpace: 'nowrap' }}>
              <DocumentType>
                ({documentType} {documentSize}kb)
              </DocumentType>
            </span>
          </DownloadLink>
        );
      } else {
        return (
          <a key={key} target={target} href={linkUrl}>
            {children}
          </a>
        );
      }
    }

    case prismic.RichTextNodeType.label: {
      const labelClass = element.data.label || undefined;
      return (
        <span key={key} className={labelClass}>
          {children}
        </span>
      );
    }
    case prismic.RichTextNodeType.span:
      return content ? (
        <Fragment key={key}>
          {content
            ? content.split('\n').reduce<ReactNode[]>((acc, p) => {
                if (acc.length === 0) {
                  return [p];
                } else {
                  const brIndex = (acc.length + 1) / 2 - 1;
                  const br = <br key={brIndex} />;
                  return [...acc, br, p];
                }
              }, [])
            : null}
        </Fragment>
      ) : null;
    default:
      return null;
  }
};

function isInternalLink(url: string): boolean {
  if (url.startsWith('#')) return true;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === 'wellcomecollection.org' ||
      parsed.hostname.endsWith('.wellcomecollection.org')
    );
  } catch {
    return false;
  }
}

/**
 * Safely extract the first string child from a React node.
 * Used by dropCapSerializer to get the first characters for drop cap styling.
 * Handles both direct strings and React elements with string children.
 */
const getFirstStringChild = (node: unknown): string | undefined => {
  if (typeof node === 'string') return node;

  if (isValidElement(node)) {
    const childArray = Children.toArray(
      (node.props as { children?: React.ReactNode })?.children
    );
    const first = childArray[0];
    return typeof first === 'string' ? first : undefined;
  }

  return undefined;
};

export const dropCapSerializer: JSXFunctionSerializer = (
  type,
  element,
  content,
  children,
  key
) => {
  if (
    type === prismic.RichTextNodeType.paragraph &&
    children[0] !== undefined
  ) {
    const firstChild = children[0];
    const firstCharacters = getFirstStringChild(firstChild);

    if (!firstCharacters) {
      return <p key={key}>{children}</p>;
    }

    const firstLetter = firstCharacters.charAt(0);
    const cappedFirstLetter = (
      <span key={key} className="drop-cap">
        {firstLetter}
      </span>
    );
    const newfirstCharacters = [cappedFirstLetter, firstCharacters.slice(1)];
    const childrenWithDropCap = [newfirstCharacters, ...children.slice(1)];

    return <p key={key}>{childrenWithDropCap}</p>;
  }
  return defaultSerializer(type, element, content, children, key);
};

/**
 * Wraps an existing serializer and replaces external hyperlinks with plain text,
 * while preserving the wrapped serializer's behaviour for internal links and all
 * other rich text nodes.
 */
export function withExternalLinkStripping(
  serializer: JSXFunctionSerializer
): JSXFunctionSerializer {
  return (type, element, content, children, key) => {
    if (element.type === prismic.RichTextNodeType.hyperlink) {
      const linkUrl = prismic.asLink(element.data, { linkResolver }) || '';
      if (!isInternalLink(linkUrl)) {
        return <span key={key}>{children}</span>;
      }
    }

    return serializer(type, element, content, children, key);
  };
}

const ACCESSIBILITY_ICON_MAP: Record<string, IconSvg> = {
  bsl: bslSquare,
  'borrowing a wheelchair': accessible,
  'audio description': audioDescribed,
  'induction loops': inductionLoop,
};

export const accessibilitySerializer: JSXFunctionSerializer = (
  type,
  element,
  content,
  children,
  key
) => {
  let icon: IconSvg | null = null;
  const isH1 = element.type === prismic.RichTextNodeType.heading1;
  const isH2 = element.type === prismic.RichTextNodeType.heading2;
  const isH3 = element.type === prismic.RichTextNodeType.heading3;

  // Only check text for heading elements
  if (isH1 || isH2 || isH3) {
    const text = element.text || '';
    const lowerText = text.toLowerCase();
    icon = ACCESSIBILITY_ICON_MAP[lowerText] || null;

    const HeadingTag = isH1 ? 'h1' : isH2 ? 'h2' : 'h3';
    const headingProps = isH1 ? { key } : { key, id: dasherize(element.text) };

    return (
      <HeadingTag {...headingProps}>
        <ConditionalWrapper
          condition={!!icon}
          wrapper={children => (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Icon icon={icon!} sizeOverride="width: 32px; height: 32px;" />
              <span>{children}</span>
            </span>
          )}
        >
          {children}
        </ConditionalWrapper>
      </HeadingTag>
    );
  }

  return defaultSerializer(type, element, content, children, key);
};
