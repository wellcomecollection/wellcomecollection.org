// Beta tests (RFC 094 in wellcomecollection/docs). A test is defined here,
// published as ready by `yarn deploy`, and started and finished with the test
// commands. See the toggles README.

import type toggleConfig from './toggles';

type PhasedFlag = (typeof toggleConfig.phasedFlags)[number];

// A variant is a feature flag turned on, or a phase of a phased flag, so a
// misspelt flag or phase fails tsc
type FlagVariant =
  | {
      flag: (typeof toggleConfig.featureFlags)[number]['id'];
      value: 'true';
    }
  | {
      [Id in PhasedFlag['id']]: {
        flag: Id;
        value: Extract<PhasedFlag, { id: Id }>['phases'][number]['id'];
      };
    }[PhasedFlag['id']];

type NoFlag = { flag?: never; value?: never };

// Set together or not at all, for a test that measures an effect
type Measurement = {
  hypothesis: string;
  primaryMetric: string;
  successCriteria: string;
};

type NoMeasurement = {
  hypothesis?: never;
  primaryMetric?: never;
  successCriteria?: never;
};

export type BetaTestDefinition = {
  // Letters, numbers, - and _ only, as it goes into the beta_tests cookie
  id: string;
  title: string;
  description: string;
  // The percentage of consenting visitors in the test
  enrolment: number;
  // The percentage of those in the test who get the variant
  split: number;
  // Path prefixes the test applies to, e.g. '/works'
  paths: readonly string[];
  // Days from reaching the planned enrolment until the result is read
  plannedDurationDays?: number;
  // Visitors needed in each of the variant and the control
  plannedSamplePerVersion?: number;
  documentationLink?: string;
  dashboardLink?: string;
} & (FlagVariant | NoFlag) &
  (Measurement | NoMeasurement);

const tests = [
  // Change nothing, for checking beta tests end to end; start with --ramp on prod
  {
    id: 'betaCheck',
    title: 'Beta test check',
    description: 'Changes nothing. Checks assignment and reporting.',
    enrolment: 100,
    split: 50,
    paths: ['/visit-us'],
  },
  {
    id: 'betaPhaseCheck',
    title: 'Beta test check with a phased flag',
    description:
      'Changes nothing. Checks a test whose variant is a phase of betaCheckPhases.',
    enrolment: 100,
    split: 50,
    paths: ['/visit-us'],
    flag: 'betaCheckPhases',
    value: 'phase1',
  },
] as const satisfies readonly BetaTestDefinition[];

export default tests;
