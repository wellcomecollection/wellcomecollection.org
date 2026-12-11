import type { PublishedBetaTest } from './definitions';
import { phaseRank } from './flags';

type BetaCohort = 'variant' | 'control' | 'outside';
type BetaAssignment = { version: number; cohort: BetaCohort };

const ENTRY_PATTERN = /^([A-Za-z0-9_-]+):([0-9]+):(variant|control|outside)$/;

/**
 * This browser's `beta_tests` cookie, as each test's assignment by id. A list
 * with any entry that can't be read is ignored whole, as the request function
 * does.
 */
export function parseBetaAssignments(
  cookie: string | undefined
): Record<string, BetaAssignment> {
  if (!cookie) return {};

  let entries: (RegExpExecArray | null)[];
  try {
    entries = decodeURIComponent(cookie)
      .split('|')
      .map(entry => ENTRY_PATTERN.exec(entry));
  } catch {
    return {};
  }
  if (entries.includes(null)) return {};

  return Object.fromEntries(
    entries.flatMap(match =>
      match
        ? [
            [
              match[1],
              { version: Number(match[2]), cohort: match[3] as BetaCohort },
            ],
          ]
        : []
    )
  );
}

/**
 * The phase of a phased flag that this browser gets from a running beta, or
 * undefined if it gets none: not in the test's variant, or a phase that
 * isn't ahead of the public one, so it would change nothing. The order is the
 * request function's: a preview cookie for the test (`toggle_<testId>`) wins,
 * `true` as the variant and `false` as the control, then the browser's own
 * choice for the flag, which keeps it out of the test, then the assignment.
 */
export function assignedBetaPhase(
  flag: {
    phases: readonly { id: string }[];
    defaultPhase: string | null;
  },
  test: PublishedBetaTest | undefined,
  assignments: Record<string, BetaAssignment>,
  previews: Record<string, string> = {},
  hasOwnChoice = false
): string | undefined {
  if (test?.state !== 'running' || test.value === undefined) return undefined;

  const preview = previews[test.id];
  let cohort = hasOwnChoice ? undefined : assignments[test.id]?.cohort;
  if (preview === 'true') cohort = 'variant';
  if (preview === 'false') cohort = 'control';
  if (cohort !== 'variant') return undefined;

  return phaseRank(flag.phases, test.value) >
    phaseRank(flag.phases, flag.defaultPhase)
    ? test.value
    : undefined;
}
