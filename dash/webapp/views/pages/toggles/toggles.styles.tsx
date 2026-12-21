import styled, { css, keyframes } from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';

export const TableOfContentsList = styled.ul`
  list-style: none;
  margin: 0 0 ${tokens.spacing.md};
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: ${tokens.spacing.xs};
  font-size: ${tokens.typography.fontSize.small};

  > li > a {
    font-weight: 600;
  }
`;

/** The subsection links that follow a top-level one, inline and dot-separated. */
export const TableOfContentsSublist = styled.ul`
  display: inline;
  list-style: none;
  margin: 0;
  padding: 0;

  > li {
    display: inline;
  }

  > li + li::before {
    content: ' · ';
  }

  &::before {
    content: ': ';
  }
`;

/** The reset button's height, which the places that hold its room are sized to. */
export const RESET_BUTTON_HEIGHT = '28px';

export const ResetButton = styled.button`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: ${tokens.spacing.xs};
  box-sizing: border-box;
  height: ${RESET_BUTTON_HEIGHT};
  padding: 0 10px;
  border: 2px solid ${tokens.colors.primary.dark};
  border-radius: ${tokens.borderRadius.small};
  background: ${tokens.colors.primary.dark};
  color: ${tokens.colors.background.default};
  font-family: ${tokens.typography.fontFamily};
  font-size: ${tokens.typography.fontSize.small};
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition: all 150ms ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  &:hover {
    background: ${tokens.colors.success.main};
    transform: translateY(-1px);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);

    @media (prefers-reduced-motion: reduce) {
      transform: none;
      box-shadow: none;
    }
  }

  &:focus-visible {
    outline: ${tokens.focus.outline};
    box-shadow: ${tokens.focus.boxShadow};
  }

  &:active {
    transform: translateY(0);
    box-shadow: none;
  }
`;

export const SearchInput = styled.input`
  width: 100%;
  padding: ${tokens.spacing.sm} ${tokens.spacing.md};
  font-size: ${tokens.typography.fontSize.base};
  font-family: ${tokens.typography.fontFamily};
  border: 2px solid ${tokens.colors.border.default};
  border-radius: ${tokens.borderRadius.medium};
  margin-bottom: ${tokens.spacing.md};
  transition: border-color 150ms ease;

  &:focus-visible {
    outline: 0.3rem double ${tokens.colors.primary.dark};
    box-shadow: 0 0 0 0.3rem ${tokens.colors.background.default};
    border-color: ${tokens.colors.primary.dark};
  }

  &::placeholder {
    color: ${tokens.colors.text.disabled};
  }
`;

export const Section = styled.section<{ $background?: string }>`
  padding: ${tokens.spacing.xl} 0;
  background: ${props => props.$background ?? 'transparent'};
`;

export const SectionInner = styled.div`
  max-width: 800px;
  margin: 0 auto;
  padding: 0 ${tokens.spacing.xl};
`;

/** A group within a section, boxed so it stands apart from its siblings. */
export const Subsection = styled.div<{ $isEmpty?: boolean }>`
  ${props =>
    props.$isEmpty
      ? css`
          padding: ${tokens.spacing.sm} ${tokens.spacing.lg};
        `
      : css`
          background: ${tokens.colors.background.default};
          border: 1px solid ${tokens.colors.border.default};
          border-radius: ${tokens.borderRadius.large};
          padding: ${tokens.spacing.lg};
        `}

  & + & {
    margin-top: ${tokens.spacing.md};
  }
`;

/** A group with nothing in it: its heading and a short message on one line. */
export const EmptyGroup = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: ${tokens.spacing.xs} ${tokens.spacing.md};
  color: ${tokens.colors.text.secondary};
`;

/**
 * A section (h2) or subsection (h3) heading with an anchor link. Render with
 * `as` to set the heading level.
 */
export const SectionHeading = styled.h2<{
  $isSubsection?: boolean;
  $isCompact?: boolean;
}>`
  margin-top: 0;
  margin-bottom: ${props => (props.$isCompact ? '0' : tokens.spacing.md)};
  font-size: ${props => {
    if (props.$isCompact) return tokens.typography.fontSize.base;
    return props.$isSubsection
      ? tokens.typography.fontSize.h3
      : tokens.typography.fontSize.h2;
  }};
  scroll-margin-top: 60px;

  /* The heading is its own anchor link; a # shows on hover or focus to say so */
  a {
    color: inherit;
    text-decoration: none;

    &::after {
      content: '#' / '';
      margin-left: ${tokens.spacing.xs};
      color: ${tokens.colors.info.main};
      opacity: 0;
      transition: opacity 150ms ease;

      @media (prefers-reduced-motion: reduce) {
        transition: none;
      }
    }

    &:hover::after,
    &:focus-visible::after {
      opacity: 1;
    }
  }
`;

/** The name of an individual toggle. Render with `as` to set the heading level. */
export const ToggleTitle = styled.h3`
  margin: 0;
  font-size: ${tokens.typography.fontSize.base};
`;

export const ToggleRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${tokens.spacing.sm};
  margin-bottom: ${tokens.spacing.md};
`;

export const ToggleHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: ${tokens.spacing.sm};
`;

export const ToggleInfo = styled.div`
  flex: 1 1 20rem;
  min-width: 0;

  /* Keep prose a readable length while the badges sit at the card's edge */
  p {
    max-width: 85ch;
  }
`;

export const ToggleControls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${tokens.spacing.sm};
`;

export const ToggleList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`;

export const ToggleListItem = styled.li`
  margin-top: ${tokens.spacing.md};
  border-top: 1px solid ${tokens.colors.border.default};
  padding-top: ${tokens.spacing.md};
`;

export const ToggleHeadingRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: ${tokens.spacing.sm};
  margin-bottom: ${tokens.spacing.xs};
`;

export const ToggleBadge = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: ${tokens.spacing.xs};
  margin-left: auto;
`;

/**
 * Where messages appear, fixed to the bottom of the viewport so they're seen
 * wherever the page is scrolled to. Always rendered so screen readers pick up
 * messages added to it.
 */
export const MessageRegion = styled.div`
  position: fixed;
  bottom: ${tokens.spacing.lg};
  left: 50%;
  transform: translateX(-50%);
  width: min(560px, calc(100vw - ${tokens.spacing.xl}));
  z-index: 20;
  pointer-events: none;
`;

const shrink = keyframes`
  from {
    transform: scaleX(1);
  }

  to {
    transform: scaleX(0);
  }
`;

/** A line along the bottom of a message that runs out as the message's time does. */
export const MessageTimer = styled.span<{ $durationMs: number }>`
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 3px;
  background: currentColor;
  opacity: 0.4;
  transform-origin: left;
  animation: ${shrink} ${props => props.$durationMs}ms linear forwards;

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

export const MessageBox = styled.div<{
  $isError?: boolean;
  $isEnabled?: boolean;
}>`
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: flex-start;
  gap: ${tokens.spacing.md};
  padding: ${tokens.spacing.sm} ${tokens.spacing.md};
  margin: 0;
  border-radius: ${tokens.borderRadius.medium};
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  pointer-events: auto;
  font-weight: bold;
  border: 1px solid
    ${props => {
      if (props.$isError) return tokens.colors.error.main;
      return props.$isEnabled
        ? tokens.colors.success.main
        : tokens.colors.info.main;
    }};
  background-color: ${props => {
    if (props.$isError) return tokens.colors.error.light;
    return props.$isEnabled
      ? tokens.colors.success.light
      : tokens.colors.info.light;
  }};
  color: ${props => {
    if (props.$isError) return tokens.colors.error.text;
    return props.$isEnabled
      ? tokens.colors.success.text
      : tokens.colors.info.text;
  }};
`;

export const MessageClose = styled.button`
  flex-shrink: 0;
  margin-left: auto;
  padding: 0 ${tokens.spacing.xs};
  border: none;
  background: transparent;
  color: inherit;
  font-size: 1.5rem;
  line-height: 1.2;
  cursor: pointer;
`;

/** The title and id on one line, sharing a baseline */
export const TitleAndId = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: ${tokens.spacing.sm};
`;

export const ToggleId = styled.span`
  font-family: ${tokens.typography.fontFamilyMono};
  font-size: ${tokens.typography.fontSize.xsmall};
  color: ${tokens.colors.text.secondary};
`;

export const ResetLink = styled.button`
  padding: 0;
  border: none;
  background: none;
  font-family: ${tokens.typography.fontFamily};
  font-size: inherit;
  font-weight: 600;
  color: ${tokens.colors.info.text};
  text-decoration: underline;
  cursor: pointer;

  &:focus-visible {
    outline: ${tokens.focus.outline};
    box-shadow: ${tokens.focus.boxShadow};
  }
`;
