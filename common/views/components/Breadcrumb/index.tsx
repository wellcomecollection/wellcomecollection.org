import { FunctionComponent } from 'react';
import styled from 'styled-components';

import { useKiosk } from '@weco/common/contexts/KioskContext';
import { BreadcrumbItems, Breadcrumbs } from '@weco/common/model/breadcrumbs';
import { classNames, typography } from '@weco/common/utils/classnames';
import { serialiseForInlineScript } from '@weco/common/utils/json';
import { breadcrumbsLd } from '@weco/common/utils/json-ld';
import { links } from '@weco/common/views/components/Header';
import { plainListStyles } from '@weco/common/views/components/styled/PlainList';
import Space from '@weco/common/views/components/styled/Space';

const BreadcrumbList = styled.ol`
  ${plainListStyles};
`;

const BreadcrumbListItem = styled.li`
  display: inline;
`;

export function getBreadcrumbItems(
  siteSection?: string,
  custom?: Breadcrumbs
): BreadcrumbItems {
  if (!siteSection) return { items: [] };

  return {
    items: siteSection
      ? [
          {
            text:
              links.find(link => link.siteSection === siteSection)?.title ||
              siteSection,
            url: siteSection ? `/${siteSection}` : '',
          },
          ...(custom || []),
        ]
      : [],
  };
}

const Breadcrumb: FunctionComponent<BreadcrumbItems> = ({
  items,
  noHomeLink,
}) => {
  const { isKiosk } = useKiosk();

  // We prepend a 'Home' breadcrumb at the start of every chain, so every page
  // will ideally always have a visible breadcrumb.
  const allItems = [
    {
      text: 'Home',
      url: '/',
      isHidden: noHomeLink,
    },
    ...items,
  ];

  const visibleItems = allItems.filter(({ isHidden }) => !isHidden);

  if (isKiosk || visibleItems.length === 0) return null;

  return (
    // Hidden in print, as the breadcrumbs aren't useful enough there
    <nav
      aria-label="Breadcrumb"
      data-component="breadcrumb"
      className="is-hidden-print"
      data-testid="breadcrumbs"
    >
      <BreadcrumbList>
        {visibleItems.map(({ text, url, prefix }, i) => {
          const LinkOrSpanTag = url ? 'a' : 'span';
          const itemClassName = typography('body', 'sm', 'regular');

          const itemContent = (
            <>
              {i > 0 && (
                <Space
                  as="span"
                  $h={{
                    size: 'xs',
                    properties: ['margin-left', 'margin-right'],
                  }}
                  aria-hidden="true"
                >
                  |
                </Space>
              )}
              {prefix}{' '}
              <LinkOrSpanTag
                className={classNames({
                  [typography('body', 'sm', 'strong')]: Boolean(prefix),
                })}
                href={url}
                data-gtm-trigger={url ? 'breadcrumb_link' : undefined}
              >
                {text}
              </LinkOrSpanTag>
            </>
          );

          return (
            <BreadcrumbListItem
              key={prefix ? `${prefix}-${text}` : text}
              className={itemClassName}
            >
              {prefix ? (
                <b className={itemClassName}>{itemContent}</b>
              ) : (
                itemContent
              )}
            </BreadcrumbListItem>
          );
        })}
      </BreadcrumbList>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialiseForInlineScript(breadcrumbsLd({ items })),
        }}
      />
    </nav>
  );
};
export default Breadcrumb;
