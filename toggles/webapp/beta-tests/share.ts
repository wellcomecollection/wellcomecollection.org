import type { Percentages, PublishedBetaTest } from './definitions';

/** The running test whose variant is a value of this flag, if there is one. */
export const runningTestFor = (
  flagId: string,
  tests: readonly PublishedBetaTest[]
): PublishedBetaTest | undefined =>
  tests.find(test => test.state === 'running' && test.flag === flagId);

/**
 * The percentage of visitors who have accepted analytics cookies who get the
 * variant: the share in the test, then the share of those in the variant,
 * to one decimal place.
 */
export const betaShare = ({ enrolment, split }: Percentages): number =>
  Number(((enrolment * split) / 100).toFixed(1));
