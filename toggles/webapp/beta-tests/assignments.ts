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
 * isn't ahead of the public one, so it would change nothing. It doesn't look
 * at the browser's own choices, which take priority over a beta.
 */
export function assignedBetaPhase(
  flag: {
    phases: readonly { id: string }[];
    defaultPhase: string | null;
  },
  test: PublishedBetaTest | undefined,
  assignments: Record<string, BetaAssignment>
): string | undefined {
  if (test?.state !== 'running' || test.value === undefined) return undefined;
  if (assignments[test.id]?.cohort !== 'variant') return undefined;

  return phaseRank(flag.phases, test.value) >
    phaseRank(flag.phases, flag.defaultPhase)
    ? test.value
    : undefined;
}
