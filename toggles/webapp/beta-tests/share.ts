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

export type BetaHistoryLine = { label: string; at: string };

/** How a running test's share has moved, oldest first, for the flag's tooltip. */
export const betaHistory = (
  test: PublishedBetaTest | undefined
): BetaHistoryLine[] => {
  if (test?.state !== 'running') return [];
  return test.history.flatMap(entry => {
    switch (entry.change) {
      case 'started':
        return [
          { label: `Beta started at ${betaShare(entry)}%`, at: entry.at },
        ];
      case 'ramped':
        return [{ label: `Updated to ${betaShare(entry)}%`, at: entry.at }];
      case 'changed':
        // A new version reassigns everyone, so it reads as a fresh start
        return [
          {
            label: `Version ${entry.version} started at ${betaShare(entry)}%`,
            at: entry.at,
          },
        ];
      default:
        return [];
    }
  });
};
