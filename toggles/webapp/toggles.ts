type ToggleTypes = 'permanent' | 'experimental' | 'test' | 'stage';

type ToggleBase = {
  id: string;
  title: string;
  description: string;
  type: ToggleTypes;
  documentationLink?: string;
};

export type FeatureFlagDefinition = ToggleBase & {
  initialValue: boolean;
};

// Only ever populated for experimental toggles. Shared by feature flags and
// phased flags - both go public and get tracked this way; a mode never does.
type WithLifecycleDates = {
  dateCreated?: string;
  dateActivated?: string;
};

export type PublishedFeatureFlag = ToggleBase &
  WithLifecycleDates & {
    defaultValue: boolean;
  };

export type ModeOption = {
  id: string;
  label: string;
  /** Shown under the mode's dropdown on the dashboard once this option is selected. */
  description?: string;
};

export type ModeDefinition = {
  id: string;
  title: string;
  description: string;
  options: readonly ModeOption[];
};

export type PhaseDefinition = {
  id: string;
  label: string;
  // What THIS phase specifically adds — keep to ~20 words. Anything longer
  // belongs in the feature's own `documentationLink` instead.
  description: string;
};

export type PhasedFlagDefinition = ToggleBase & {
  // Ordered earliest to latest. Selecting a phase in the dashboard shows
  // that phase's work plus everything from the phases before it.
  phases: readonly PhaseDefinition[];
  // The phase that's public the first time this flag is published - for a
  // feature whose earlier phases already shipped behind a boolean flag.
  // Like a feature flag's initialValue, it's only read for a brand new
  // flag; after that the public phase changes via setDefaultValueFor.
  initialPhase?: string;
};

export type PublishedPhasedFlag = ToggleBase &
  WithLifecycleDates & {
    phases: readonly PhaseDefinition[];
    // What's actually public. Null the first time a phased flag is
    // published, unless its definition set an initialPhase (for a feature
    // whose earlier phases already shipped behind a boolean flag) - either
    // way, set explicitly from then on as each phase ships, the same way
    // PublishedFeatureFlag.defaultValue works for booleans.
    defaultPhase: string | null;
  };

const toggleConfig = {
  // Feature flags (permanent toggles, experiments, stage toggles)
  // Toggles of type 'stage' will only be applied on stage
  featureFlags: [
    {
      id: 'apiToolbar',
      title: 'API toolbar',
      initialValue: false,
      description: 'A toolbar to help us navigate the secret depths of the API',
      type: 'permanent',
    },
    {
      id: 'toggleWidget',
      title: 'Toggle widget',
      initialValue: false,
      description:
        'A floating widget to preview a toggle a dashboard user has starred, without going through the toggles dashboard.',
      type: 'permanent',
    },
    {
      id: 'betaTestsExempt',
      title: 'Opt out of all betas',
      initialValue: false,
      description:
        "Keeps you out of every beta test, so you aren't assigned or counted in results. You can still preview a test's versions with a ?toggle= link.",
      type: 'permanent',
    },
    {
      id: 'conceptsSearch',
      title: 'Concepts search',
      initialValue: false,
      description:
        'Enables the concepts search tab and functionality in the search interface',
      type: 'permanent',
    },
    {
      id: 'disableRequesting',
      title: 'Disables requesting functionality',
      description:
        'Replaces the "sign into your library account to request items" message, with "requesting is currently unavailable". Adds a note to say when requesting will be available again.',
      documentationLink:
        'https://app.gitbook.com/o/-LumfFcEMKx4gYXKAZTQ/s/mNeKBZYcfnVQtLDYvJ5T/turn-off-requesting',
      initialValue: false,
      type: 'permanent',
    },
    {
      id: 'disableSignup',
      title: 'Pauses library membership sign-up',
      description:
        'Sends anyone who tries to sign up for a library account to a page saying sign-up is paused. Pair it with the Auth0 sign-up pause in the identity repo.',
      documentationLink:
        'https://github.com/wellcomecollection/identity/blob/main/docs/runbook.md#pausing-sign-up-and-login',
      initialValue: false,
      type: 'permanent',
    },
    {
      id: 'disableLogin',
      title: 'Pauses library account sign-in',
      description:
        'Sends anyone trying to sign in to, or sign up for, a library account to a page saying sign-in is paused. People already signed in stay signed in. Pair it with the Auth0 login pause in the identity repo, and with disableRequesting.',
      documentationLink:
        'https://github.com/wellcomecollection/identity/blob/main/docs/runbook.md#pausing-sign-up-and-login',
      initialValue: false,
      type: 'permanent',
    },
    {
      id: 'stagingApi',
      title: 'Staging API',
      initialValue: false,
      description: 'Use the staging Wellcome APIs',
      type: 'permanent',
    },
    {
      id: 'identityApiV2',
      title: 'Identity API v2',
      initialValue: false,
      description:
        'Send account requests to the v2 identity API, which is backed by FOLIO, for patrons linked to FOLIO. Everyone else stays on v1.',
      type: 'permanent',
    },
    {
      id: 'aggregationsInSearch',
      title: 'Aggregations in search',
      initialValue: true,
      description:
        'Whether to enable aggregations in search. Aggregations are an expensive part of the query, and they can be temporarily disabled if the API is having performance issues.',
      type: 'permanent',
    },
    {
      id: 'issuesBanner',
      title: 'Banner for issues across the website',
      initialValue: false,
      description:
        "Banner to display publicly when we're experiencing issues across the website that will take longer to fix or are out of our control.",
      type: 'permanent',
    },
    {
      id: 'prismicStage',
      title: 'Use Prismic stage environment content',
      initialValue: false,
      description:
        "Makes all content queries to the Prismic stage environment instead of production. Useful for testing model changes or previewing landing page changes that wouldn't be possible with standard Prismic preview.",
      type: 'permanent',
    },
    {
      id: 'themePagesAllFields',
      title: 'Show all fields on theme pages',
      initialValue: false,
      description:
        'Show all experimental fields on theme pages, including alternative labels, broader topics, etc.',
      type: 'permanent',
    },
    {
      id: 'masonryImages',
      title: 'Masonry images',
      initialValue: false,
      description:
        'Shows image search results in a masonry grid, with titles under the images. Only applies when the image sidebar preview is on.',
      type: 'experimental',
    },
    {
      id: 'brandIcons',
      title: 'Brand icons',
      initialValue: false,
      description:
        'Swaps our icons for their matches from the shared Wellcome icon set (@wellcometrust/wellcome-icons).',
      type: 'experimental',
    },
    {
      id: 'showFeaturedThemes',
      title: 'Show Featured themes',
      initialValue: false,
      description:
        "Displays featured category in 'Browse by theme' on the collections landing page",
      type: 'experimental',
    },
  ] as const,
  // Phased flags: like a feature flag, but with an ordered set of phases
  // instead of on/off. Selecting a phase always includes every phase before it.
  phasedFlags: [
    {
      id: 'thematicBrowsingPhases',
      title: 'Thematic browsing',
      description:
        'Staged rollout of thematic browsing, replacing the thematicBrowsing and thematicBrowsingSubCategory feature flags.',
      type: 'experimental',
      phases: [
        {
          id: 'categoryPages',
          label: 'Phase 1',
          description:
            'The three thematic browsing category pages (subjects, people & organisations, types & techniques) become accessible.',
        },
        {
          id: 'subCategoryPages',
          label: 'Phase 2',
          description:
            'Subject sub-category pages become accessible, and the subjects category page gains a sub-category menu.',
        },
      ],
    },
    {
      id: 'archiveBrowsingPhases',
      title: 'Archive browsing',
      description: 'Staged rollout of archive browsing.',
      type: 'experimental',
      phases: [
        {
          id: 'mvp',
          label: 'Phase 1',
          description:
            "The archives landing page, archive category pages, and the 'Browse archives' link on the archive card list.",
        },
      ],
    },
    {
      id: 'imageSidebarPhases',
      title: 'Image sidebar preview',
      description:
        'Staged rollout of the image sidebar preview, replacing the image modal on the image search page.',
      type: 'experimental',
      phases: [
        {
          id: 'phase1',
          label: 'Phase 1',
          description:
            'Clicking an image opens its details in a sidebar instead of a modal, with the selected image highlighted in the grid.',
        },
        {
          id: 'phase2',
          label: 'Phase 2',
          description: 'Re-sizable viewing pane.',
        },
        {
          id: 'phase3',
          label: 'Phase 3',
          description:
            'Previous and next buttons (and arrow keys) in the sidebar, to move through the results without going back to the grid.',
        },
        {
          id: 'phase4',
          label: 'Phase 4',
          description:
            'Labelled metadata (date, physical description, contributor, technique, licence) in the sidebar, with Open image and Read full details buttons.',
        },
      ],
    },
    {
      id: 'betaCheckPhases',
      title: 'Beta test check phases',
      description:
        'A phased flag nothing on the site reads, varied by the betaPhaseCheck beta test so the test mechanism can be checked without changing anything visitors see.',
      type: 'experimental',
      phases: [
        { id: 'phase1', label: 'Phase 1', description: 'Changes nothing.' },
        {
          id: 'phase2',
          label: 'Phase 2',
          description: 'Changes nothing, even more.',
        },
      ],
    },
  ] as const,
  // Modes are toggles whose value is a selected option string rather than a boolean.
  // They are activated via a cookie containing the option value.
  modes: [
    {
      id: 'kioskMode',
      title: 'Kiosk mode',
      description:
        'Select which kiosk device this browser represents and it will activate kiosk-specific behaviour and layout.\n\n<strong>Selecting a kiosk mode will override any cookie consent settings and automatically grant consent for analytics and marketing.</strong>',
      options: [
        {
          id: 'devMode',
          label: 'Developer mode',
          description:
            'Test kiosk features without setting off the Inactivity modal.',
        },
        { id: 'RR-iPad1', label: 'Reading Room: iPad 1' },
        { id: 'RR-iPad2', label: 'Reading Room: iPad 2' },
        { id: 'TR-iPad1', label: 'Tenderness & Rage: iPad 1' },
        { id: 'TR-iPad2', label: 'Tenderness & Rage: iPad 2' },
        { id: 'LIB-iPad1', label: 'Library entrance: iPad 1' },
        { id: 'LIB-iPad2', label: 'Library entrance: iPad 2' },
      ],
    },
    {
      id: 'cataloguePipeline',
      title: 'Catalogue pipeline',
      description:
        'Serves works, images and concepts from the selected catalogue pipeline, by adding its <code>elasticCluster</code> param to every catalogue API query. If that cluster is unavailable, requests fail with an error page rather than falling back to the default pipeline (theme cards render empty instead).',
      options: [
        {
          id: 'folio-testing',
          label: 'FOLIO pipeline',
          description:
            'A preview of the 2026-10-20 FOLIO pipeline, so it can be checked before it replaces the default.',
        },
      ],
    },
  ] as const,
};

export default toggleConfig;
