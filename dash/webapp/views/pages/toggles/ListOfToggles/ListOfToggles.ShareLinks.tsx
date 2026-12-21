import {
  FunctionComponent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import styled from 'styled-components';

import { tokens } from '@weco/dash/views/themes/tokens';

import {
  IconActionButton,
  IconActionWrapper,
  useFlashMessage,
} from '../toggles.FlashBadgeIconButton';
import { SiteLink } from './ListOfToggles.ShareLinks.helpers';

// Where the panel starts, from the trigger's left edge. Also used to work out
// whether it would run off the window
const PANEL_LEFT = -4;

const Trigger = styled(IconActionButton)`
  &[aria-expanded='true'] {
    background: ${tokens.colors.info.light};
    color: ${tokens.colors.info.text};
  }
`;

// Moved left by $shift when it would run off the window
const Panel = styled.div<{ $shift: number }>`
  position: absolute;
  top: calc(100% + 10px);
  left: ${props => PANEL_LEFT - props.$shift}px;

  /* Above the phase markers, which it covers on a narrow window */
  z-index: 10;
  box-sizing: border-box;
  width: min(430px, calc(100vw - ${tokens.spacing.xl}));
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: ${tokens.spacing.md};
  border: 1px solid ${tokens.colors.border.default};
  border-radius: 12px;
  background: ${tokens.colors.white};
  box-shadow:
    0 12px 32px rgba(17, 26, 28, 0.14),
    0 2px 6px rgba(17, 26, 28, 0.08);
  font-family: ${tokens.typography.fontFamily};
  font-size: ${tokens.typography.fontSize.small};
  font-weight: 400;
  color: ${tokens.colors.text.primary};
  text-align: left;

  /* The display above would otherwise win over the hidden attribute */
  &[hidden] {
    display: none;
  }

  /* The notch, pointing at the middle of the trigger */
  &::before {
    content: '';
    position: absolute;
    top: -7px;
    left: ${props => 10 + props.$shift}px;
    width: 12px;
    height: 12px;
    border-top: 1px solid ${tokens.colors.border.default};
    border-left: 1px solid ${tokens.colors.border.default};
    background: ${tokens.colors.white};
    transform: rotate(45deg);
  }
`;

const Separator = styled.hr`
  margin: 0 -${tokens.spacing.md};
  border: none;
  border-top: 1px solid ${tokens.colors.background.sectionDark};
`;

const GroupRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const GroupHead = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
`;

const GroupIcon = styled.span`
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: ${tokens.colors.background.section};
`;

const GroupTitle = styled.p`
  margin: 0;
  font-size: ${tokens.typography.fontSize.small};
  font-weight: 700;
`;

const Explanation = styled.p`
  margin: 2px 0 0;
  font-size: 13px;
  line-height: 1.4;
  color: ${tokens.colors.text.secondary};
`;

// Indented to line up with the group's title, past its icon
const LinkList = styled.ul`
  margin: 0 0 0 38px;
  padding: 0;
  list-style: none;
  border: 1px solid ${tokens.colors.border.default};
  border-radius: ${tokens.borderRadius.medium};
`;

const LinkRow = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 6px 6px 12px;

  & + & {
    border-top: 1px solid ${tokens.colors.background.sectionDark};
  }
`;

const LinkLabel = styled.span`
  font-weight: 500;
`;

const LinkDescription = styled.span`
  display: block;
  font-size: 13px;
  color: ${tokens.colors.text.secondary};
`;

const CopyButton = styled.button<{ $copied: boolean }>`
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid
    ${props =>
      props.$copied
        ? tokens.colors.success.light
        : tokens.colors.border.default};
  border-radius: 6px;
  background: ${props =>
    props.$copied ? tokens.colors.success.light : tokens.colors.white};
  color: ${props =>
    props.$copied ? tokens.colors.success.text : tokens.colors.text.primary};
  font-family: inherit;
  font-size: ${tokens.typography.fontSize.small};
  font-weight: ${props => (props.$copied ? 600 : 500)};
  cursor: pointer;

  &:disabled {
    color: ${tokens.colors.text.disabled};
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: ${tokens.focus.outline};
    box-shadow: ${tokens.focus.boxShadow};
  }

  &:hover:not(:disabled) {
    background: ${props =>
      props.$copied ? tokens.colors.success.light : tokens.colors.info.light};
  }
`;

const VisuallyHidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const LinkIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.72-1.71" />
  </svg>
);

const DashboardIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 9h18" />
    <path d="M9 9v11" />
  </svg>
);

const GlobeIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" />
  </svg>
);

const CopyIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a1 1 0 0 1 1-1h9" />
  </svg>
);

const CheckIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12l5 5 9-10" />
  </svg>
);

type ShareLinksProps = {
  toggleId: string;
  title: string;
  /**
   * A feature flag's dashboard link turns it on; a phased flag's only scrolls
   * to it, as there's no single phase to pick.
   */
  dashboardLink: 'enable' | 'anchor';
  dashboardExplanation: string;
  siteLinks: SiteLink[];
  /** Shown instead of the site links when there are none. */
  noSiteLinksExplanation?: string;
};

const dashboardUrl = (
  toggleId: string,
  dashboardLink: ShareLinksProps['dashboardLink']
): string => {
  const base = `${window.location.origin}${window.location.pathname}`;
  return dashboardLink === 'anchor'
    ? `${base}#toggle-${toggleId}`
    : `${base}?enableToggle=${encodeURIComponent(toggleId)}`;
};

/**
 * The link icon next to a flag's name, which opens a panel of links to copy:
 * one to the flag on the dashboard, and `?toggle=` links that set it on the
 * site for whoever opens them, e.g. in user testing.
 */
const ShareLinks: FunctionComponent<ShareLinksProps> = ({
  toggleId,
  title,
  dashboardLink,
  dashboardExplanation,
  siteLinks,
  noSiteLinksExplanation,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, flashCopied] = useFlashMessage<string>();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const panelId = useId();

  useLayoutEffect(() => {
    if (!isOpen) return;

    const place = () => {
      if (!wrapperRef.current || !panelRef.current) return;
      const panelLeft =
        wrapperRef.current.getBoundingClientRect().left + PANEL_LEFT;

      // How far past the window's right edge, less a margin, it would reach
      const overflow =
        panelLeft +
        panelRef.current.offsetWidth -
        (document.documentElement.clientWidth -
          parseInt(tokens.spacing.md, 10));
      setShift(Math.max(0, overflow));
    };
    place();

    // The panel's width and the trigger's position both follow the window's
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  const copyButton = (
    key: string,
    getUrl: () => string,
    ariaLabel: string,
    disabled = false
  ) => (
    <CopyButton
      type="button"
      aria-label={ariaLabel}
      onClick={async () => {
        await navigator.clipboard.writeText(getUrl());
        flashCopied(key);
      }}
      $copied={copied === key}
      disabled={disabled}
    >
      {copied === key ? <CheckIcon /> : <CopyIcon />}
      {copied === key ? 'Copied' : 'Copy'}
    </CopyButton>
  );

  return (
    <IconActionWrapper
      ref={wrapperRef}
      // Tabbing out of the panel closes it, like clicking outside it. Focus
      // going nowhere (relatedTarget null) is a click on the panel's text,
      // e.g. to select it, and a click outside is handled above
      onBlur={event => {
        const next = event.relatedTarget as Node | null;
        if (next && !wrapperRef.current?.contains(next)) {
          setIsOpen(false);
        }
      }}
    >
      <Trigger
        ref={triggerRef}
        type="button"
        aria-label={`Links for ${title}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        title="Links to copy"
        onClick={() => setIsOpen(open => !open)}
      >
        <LinkIcon />
        {/* Says it opens something, like a dropdown */}
        <svg
          width="10"
          height="16"
          viewBox="0 0 10 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 11l3 3 3-3" />
        </svg>
      </Trigger>

      <Panel
        ref={panelRef}
        id={panelId}
        role="group"
        aria-label={`Links for ${title}`}
        hidden={!isOpen}
        $shift={shift}
      >
        <GroupRow>
          <GroupHead>
            <GroupIcon>
              <DashboardIcon />
            </GroupIcon>
            <div>
              <GroupTitle>On the dashboard</GroupTitle>
              <Explanation>{dashboardExplanation}</Explanation>
            </div>
          </GroupHead>
          {copyButton(
            'dashboard',
            () => dashboardUrl(toggleId, dashboardLink),
            `Copy dashboard link for ${title}`
          )}
        </GroupRow>

        <Separator />

        <GroupHead>
          <GroupIcon>
            <GlobeIcon />
          </GroupIcon>
          <div>
            <GroupTitle>On the site</GroupTitle>
            <Explanation>
              {siteLinks.length > 0
                ? 'Shows a version to whoever opens the link, on the home page, for 1 hour.'
                : noSiteLinksExplanation}
            </Explanation>
          </div>
        </GroupHead>
        {siteLinks.length > 0 && (
          <LinkList>
            {siteLinks.map(link => (
              <LinkRow key={link.url}>
                <span>
                  <LinkLabel>{link.label}</LinkLabel>
                  {(link.description || link.isSameAsPublic) && (
                    <LinkDescription>
                      {link.isSameAsPublic
                        ? 'Same as the public site'
                        : link.description}
                    </LinkDescription>
                  )}
                </span>
                {copyButton(
                  link.url,
                  () => link.url,
                  `Copy site link for ${title}: ${link.label}`,
                  link.isSameAsPublic
                )}
              </LinkRow>
            ))}
          </LinkList>
        )}

        <VisuallyHidden role="status">{copied && 'Link copied'}</VisuallyHidden>
      </Panel>
    </IconActionWrapper>
  );
};

export default ShareLinks;
