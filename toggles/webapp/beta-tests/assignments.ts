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

/**
 * Whether this browser has accepted analytics cookies, from the
 * `CookieControl` cookie the consent banner sets, read as the request
 * function reads it. No cookie means the banner hasn't been answered, so no.
 */
export function analyticsConsent(cookie: string | undefined): boolean {
  if (!cookie) return false;
  for (const value of [cookie, safeDecode(cookie)]) {
    try {
      const parsed = JSON.parse(value);
      return parsed?.optionalCookies?.analytics === 'accepted';
    } catch {
      // Try the next form
    }
  }
  return false;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export type BetaStatus =
  | 'hidden'
  | 'preview-variant'
  | 'preview-control'
  | 'opted-out'
  | 'own-choice'
  | 'assigned'
  | 'not-assigned'
  | 'no-consent'
  | 'unknown';

/**
 * What this browser gets from a flag's running beta, for the line under the
 * flag. The order is the request function's: a kiosk is left out, then a
 * preview, opting out or no analytics consent, the browser's own choice for
 * the flag, and the `beta_tests` assignment. With no assignment, it says it
 * can't tell why.
 */
export function betaStatus({
  test,
  assignments,
  previews,
  hasOwnChoice,
  isOptedOut,
  isKiosk,
  consent,
}: {
  test: PublishedBetaTest | undefined;
  assignments: Record<string, BetaAssignment>;
  previews: Record<string, string>;
  hasOwnChoice: boolean;
  isOptedOut: boolean;
  isKiosk: boolean;
  consent: boolean | undefined;
}): BetaStatus {
  if (test?.state !== 'running' || isKiosk) return 'hidden';
  if (previews[test.id] === 'true') return 'preview-variant';
  if (previews[test.id] === 'false') return 'preview-control';
  if (isOptedOut) return 'opted-out';

  // The request function treats no consent like opting out, even with a
  // leftover assignment
  if (consent === false) return 'no-consent';
  if (hasOwnChoice) return 'own-choice';

  const cohort = assignments[test.id]?.cohort;
  if (cohort === 'variant') return 'assigned';
  if (cohort) return 'not-assigned';
  return 'unknown';
}
