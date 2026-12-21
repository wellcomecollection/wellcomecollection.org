import { ModeDefinition, PublishedPhasedFlag } from '@weco/toggles';

import { FeatureFlag } from '../toggles.helpers';

// Permanent flags useful to everyone, listed before the Digital team ones.
const GENERAL_FEATURE_FLAG_IDS = [
  'apiToolbar',
  'toggleWidget',
  'betaTestsExempt',
];

export type DigitalTeamSubgroup = {
  id: string;
  title: string;
  featureFlags: FeatureFlag[];
};

// In order of day-to-day use. A Digital team flag missing from these goes in
// an "Other" subgroup at the end, so a new flag still shows up.
const DIGITAL_TEAM_SUBGROUPS = [
  {
    id: 'data-sources',
    title: 'Data sources',
    flagIds: ['stagingApi', 'identityApiV2', 'prismicStage'],
  },
  {
    id: 'inspecting-content',
    title: 'Inspecting content',
    flagIds: ['conceptsSearch', 'themePagesAllFields'],
  },
  {
    id: 'incidents',
    title: 'Incidents',
    flagIds: [
      'issuesBanner',
      'disableRequesting',
      'disableSignup',
      'disableLogin',
      'aggregationsInSearch',
    ],
  },
];

const OTHER_SUBGROUP = { id: 'other', title: 'Other' };

/** Splits the Digital team flags into their subgroups, leaving out empty ones. */
const groupDigitalTeamFlags = (
  featureFlags: FeatureFlag[]
): DigitalTeamSubgroup[] => {
  const knownIds = DIGITAL_TEAM_SUBGROUPS.flatMap(s => s.flagIds);
  const subgroups = [
    ...DIGITAL_TEAM_SUBGROUPS.map(({ id, title, flagIds }) => ({
      id,
      title,
      featureFlags: featureFlags
        .filter(t => flagIds.includes(t.id))
        .sort((a, b) => flagIds.indexOf(a.id) - flagIds.indexOf(b.id)),
    })),
    {
      ...OTHER_SUBGROUP,
      featureFlags: featureFlags.filter(t => !knownIds.includes(t.id)),
    },
  ];
  return subgroups.filter(s => s.featureFlags.length > 0);
};

type Toggles = {
  featureFlags: FeatureFlag[];
  phasedFlags: PublishedPhasedFlag[];
  modes: ModeDefinition[];
};

/** The toggles that match the search, grouped as the page lists them. */
export const filterToggles = (
  { featureFlags, phasedFlags, modes }: Toggles,
  searchQuery: string
) => {
  const filterFeatureFlags = (flagList: FeatureFlag[]) => {
    if (!searchQuery) return flagList;
    const query = searchQuery.toLowerCase();
    return flagList.filter(
      t =>
        t.title.toLowerCase().includes(query) ||
        t.description.toLowerCase().includes(query) ||
        t.id.toLowerCase().includes(query)
    );
  };

  const generalFeatureFlags = filterFeatureFlags(
    featureFlags
      .filter(t => GENERAL_FEATURE_FLAG_IDS.includes(t.id))
      // Order by this list rather than by toggles.json's own feature flag
      // order, so it doesn't depend on that order matching too (and isn't
      // at the mercy of toggles.json actually being deployed up to date).
      .sort(
        (a, b) =>
          GENERAL_FEATURE_FLAG_IDS.indexOf(a.id) -
          GENERAL_FEATURE_FLAG_IDS.indexOf(b.id)
      )
  );
  const permanentFeatureFlags = filterFeatureFlags(
    featureFlags
      .filter(t => t.type === 'permanent')
      .filter(t => !GENERAL_FEATURE_FLAG_IDS.includes(t.id))
  );
  const digitalTeamSubgroups = groupDigitalTeamFlags(permanentFeatureFlags);
  const experimentalFeatureFlags = filterFeatureFlags(
    featureFlags.filter(t => t.type === 'experimental')
  );
  const stageFeatureFlags = filterFeatureFlags(
    featureFlags.filter(t => t.type === 'stage')
  );
  const filteredPhasedFlags: PublishedPhasedFlag[] = searchQuery
    ? phasedFlags.filter(flag => {
        const query = searchQuery.toLowerCase();
        return (
          flag.title.toLowerCase().includes(query) ||
          flag.description.toLowerCase().includes(query) ||
          flag.id.toLowerCase().includes(query) ||
          flag.phases.some(
            phase =>
              phase.label.toLowerCase().includes(query) ||
              phase.description.toLowerCase().includes(query)
          )
        );
      })
    : phasedFlags;

  const filteredModes: ModeDefinition[] = searchQuery
    ? modes.filter(m => {
        const query = searchQuery.toLowerCase();
        return (
          m.title.toLowerCase().includes(query) ||
          m.description.toLowerCase().includes(query) ||
          m.id.toLowerCase().includes(query) ||
          m.options.some(opt => opt.label.toLowerCase().includes(query))
        );
      })
    : modes;

  const hasPermanent =
    generalFeatureFlags.length > 0 || permanentFeatureFlags.length > 0;
  const hasWorkInProgress =
    experimentalFeatureFlags.length > 0 ||
    stageFeatureFlags.length > 0 ||
    filteredPhasedFlags.length > 0;

  const totalResults =
    generalFeatureFlags.length +
    permanentFeatureFlags.length +
    experimentalFeatureFlags.length +
    stageFeatureFlags.length +
    filteredPhasedFlags.length +
    filteredModes.length;

  return {
    generalFeatureFlags,
    permanentFeatureFlags,
    digitalTeamSubgroups,
    experimentalFeatureFlags,
    stageFeatureFlags,
    filteredPhasedFlags,
    filteredModes,
    hasPermanent,
    hasWorkInProgress,
    totalResults,
  };
};
