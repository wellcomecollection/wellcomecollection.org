// Beta tests (RFC 094 in wellcomecollection/docs). A test is defined here,
// published as ready by `yarn deploy`, and started and finished with the test
// commands. See the toggles README.

// Set together or not at all, for a test that measures an effect
type Measurement = {
  hypothesis: string;
  primaryMetric: string;
  successCriteria: string;
} & ({ plannedSample: string } | { plannedDuration: string });

type NoMeasurement = {
  hypothesis?: never;
  primaryMetric?: never;
  successCriteria?: never;
  plannedSample?: never;
  plannedDuration?: never;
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
  // A feature flag or phased flag, and the value the variant turns on
  flag?: string;
  value?: string;
  documentationLink?: string;
  dashboardLink?: string;
} & (Measurement | NoMeasurement);

const tests = [] as const satisfies readonly BetaTestDefinition[];

export default tests;
