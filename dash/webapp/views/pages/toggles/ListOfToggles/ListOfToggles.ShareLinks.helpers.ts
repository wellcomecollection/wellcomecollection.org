import {
  phaseLadder,
  PublishedPhasedFlag,
  TOGGLE_OFF_VALUE,
  TOGGLE_RESET_VALUE,
} from '@weco/toggles';

import { FeatureFlag } from '../toggles.helpers';

/** A row in the share panel's "On the site" group. */
export type SiteLink = {
  label: string;
  description?: string;
  url: string;
  /**
   * The link would show what everyone already sees. Only while no beta test
   * is running on the flag: a `?toggle=` link counts as the person's own
   * choice, which takes them out of their beta group, so then it does change
   * something.
   */
  isSameAsPublic: boolean;
};

const SITE_ORIGIN = 'https://wellcomecollection.org';

// Stage toggles are only applied on stage
const STAGE_SITE_ORIGIN = 'https://www-stage.wellcomecollection.org';

/**
 * A `?toggle=` link to the home page. Its cookie lasts an hour (see
 * togglePresetCookies in common/server-data/toggles.ts). Without a value, it
 * uses the bare `?toggle=id` form, which turns a feature flag on.
 */
const siteLink = (
  toggle: { id: string; type: string },
  value?: string
): string => {
  const origin = toggle.type === 'stage' ? STAGE_SITE_ORIGIN : SITE_ORIGIN;
  const preset = value === undefined ? toggle.id : `${toggle.id}:${value}`;
  return `${origin}/?toggle=${preset}`;
};

const resetLink = (toggle: { id: string; type: string }): SiteLink => ({
  label: 'Back to the public site',
  description: 'Undoes any of the links above straight away',
  url: siteLink(toggle, TOGGLE_RESET_VALUE),
  isSameAsPublic: false,
});

/**
 * The site links for a feature flag. Empty for a flag that's public and
 * isn't experimental, since a link can't turn that off.
 */
export function featureFlagSiteLinks(
  flag: FeatureFlag,
  hasRunningBeta: boolean
): SiteLink[] {
  const isExperimental = flag.type === 'experimental';
  if (flag.defaultValue && !isExperimental) return [];

  return [
    {
      label: 'On',
      url: siteLink(flag),
      isSameAsPublic: flag.defaultValue && !hasRunningBeta,
    },
    ...(flag.defaultValue
      ? [
          {
            label: 'Without it',
            description: 'The version from before it went public',
            url: siteLink(flag, TOGGLE_OFF_VALUE),
            isSameAsPublic: false,
          },
        ]
      : []),
    resetLink(flag),
  ];
}

/**
 * The site links for a phased flag: one per step the dashboard shows (Off
 * only once a phase is public, as the site ignores `off` until then), then
 * the reset.
 */
export function phasedFlagSiteLinks(
  flag: PublishedPhasedFlag,
  hasRunningBeta: boolean
): SiteLink[] {
  return [
    ...phaseLadder(flag, undefined).map(step => ({
      label: step.label,
      description: step.id === TOGGLE_OFF_VALUE ? step.description : undefined,
      url: siteLink(flag, step.id),
      isSameAsPublic: step.id === flag.defaultPhase && !hasRunningBeta,
    })),
    resetLink(flag),
  ];
}
