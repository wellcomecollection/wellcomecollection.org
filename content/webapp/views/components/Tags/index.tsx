import { FunctionComponent, useEffect, useRef, useState } from 'react';
import styled, { css } from 'styled-components';

import { LinkProps } from '@weco/common/model/link-props';
import { typography } from '@weco/common/utils/classnames';
import { ENHANCED_CLASS } from '@weco/common/utils/enhanced';
import PlainList from '@weco/common/views/components/styled/PlainList';
import Space from '@weco/common/views/components/styled/Space';
import { SelectableTagLink } from '@weco/content/views/components/SelectableTags';

export type TagType = {
  textParts: string[];
  linkAttributes: LinkProps;
};

const TagInner = styled.span`
  white-space: normal;
  display: inline-block;
  text-align: left;
  line-height: 1.2;
`;

type PartWithSeparatorProps = {
  $separator: string;
  $isLast: boolean;
};

const NBSP = '\\00a0';

const PartWithSeparator = styled.span.attrs({
  className: typography('body', 'md', 'regular'),
})<PartWithSeparatorProps>`
  &::after {
    display: ${props => (props.$isLast ? 'none' : 'inline')};

    /* non-breaking space (\u00A0) keeps characters that would otherwise break (e.g. hyphens) stuck to the preceding text */
    content: '${NBSP}${props => props.$separator}${NBSP}';
  }
`;

const LinkWrapper = styled(Space).attrs({
  $v: { size: 'xs', properties: ['margin-bottom'] },
  $h: { size: 'xs', properties: ['margin-right'] },
})`
  display: inline-block;
`;

// Collapsing in CSS rather than from isEnhanced stops the list painting
// full-length and then shrinking once React loads.
const TagItem = styled(LinkWrapper)<{ $isBeyondLimit: boolean }>`
  ${props =>
    props.$isBeyondLimit &&
    css`
      .${ENHANCED_CLASS} & {
        display: none;
      }
    `}
`;

const ControlItem = styled(LinkWrapper)`
  display: none;

  .${ENHANCED_CLASS} & {
    display: inline-block;
  }
`;

const ShowAllButton = styled.button.attrs({
  type: 'button',
  className: typography('body', 'md', 'regular'),
})`
  display: inline-block;
  color: inherit;
  padding: 0;

  text-decoration: underline;
  text-underline-offset: 0.1em;

  &:hover {
    text-decoration-color: transparent;
  }
`;

export type Props = {
  tags: TagType[];
  isFirstPartBold?: boolean;
  separator?: string;
  /** Shows only this many tags, behind a control that reveals the rest. */
  maxVisible?: number;
  showAllText?: string;
  showFewerText?: string;
};

const Tags: FunctionComponent<Props> = ({
  tags,
  isFirstPartBold = true,
  separator = '–',
  maxVisible,
  showAllText = 'Show all',
  showFewerText = 'Show fewer',
}) => {
  const [isShowingAll, setIsShowingAll] = useState(false);
  const firstRevealedTagRef = useRef<HTMLAnchorElement>(null);

  const limit =
    maxVisible !== undefined && tags.length > maxVisible
      ? maxVisible
      : undefined;
  const isCollapsed = limit !== undefined && !isShowingAll;

  // Revealed tags land before the control in tab order, so move focus to the
  // first one.
  useEffect(() => {
    if (isShowingAll) firstRevealedTagRef.current?.focus();
  }, [isShowingAll]);

  return (
    <Space
      data-component="tags"
      $v={{ size: 'xs', negative: true, properties: ['margin-bottom'] }}
    >
      <PlainList>
        {/* Have to use index for key because some LCSH and MSH are the same and therefore textParts aren't unique */}
        {tags.map(({ textParts, linkAttributes }, i) => {
          const tagInner = (
            <TagInner>
              {textParts.map((part, i, arr) => (
                <PartWithSeparator
                  key={part}
                  $separator={i === 0 ? '|' : separator}
                  $isLast={i === arr.length - 1}
                >
                  <span
                    className={
                      i === 0 && isFirstPartBold
                        ? typography('body', 'md', 'strong')
                        : typography('body', 'md', 'regular')
                    }
                  >
                    {part}
                  </span>
                </PartWithSeparator>
              ))}
            </TagInner>
          );

          const tagRef = i === maxVisible ? firstRevealedTagRef : undefined;

          return (
            <TagItem as="li" key={i} $isBeyondLimit={isCollapsed && i >= limit}>
              <SelectableTagLink
                ref={tagRef}
                href={linkAttributes.href}
                $lineColor="neutral.70"
                $lineThickness={1.4}
                $isSelected={false}
              >
                {tagInner}
              </SelectableTagLink>
            </TagItem>
          );
        })}

        {limit !== undefined && (
          <ControlItem as="li">
            <ShowAllButton
              aria-expanded={isShowingAll}
              data-gtm-trigger={isShowingAll ? 'show-fewer' : 'show-all'}
              onClick={() => setIsShowingAll(!isShowingAll)}
            >
              {isShowingAll ? (
                showFewerText
              ) : (
                <>
                  <span aria-hidden="true">{`+\u00A0`}</span>
                  {showAllText}
                </>
              )}
            </ShowAllButton>
          </ControlItem>
        )}
      </PlainList>
    </Space>
  );
};

export default Tags;
