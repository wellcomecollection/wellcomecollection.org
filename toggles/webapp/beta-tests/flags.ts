import type { TestsFile } from './definitions';

type PublicFlags = {
  featureFlags: readonly { id: string; defaultValue: boolean }[];
  phasedFlags?: readonly {
    id: string;
    phases: readonly { id: string }[];
    defaultPhase: string | null;
  }[];
};

// A phase's place in its flag, with nothing public (null) below every phase
export const phaseRank = (
  phases: readonly { id: string }[],
  phase: string | null
) => phases.findIndex(p => p.id === phase);

/**
 * Throws if a test's variant is no different from what the public already
 * gets, because its flag's public value has reached the variant's value.
 */
export function checkVariantAhead(
  test: { id: string; flag?: string; value?: string },
  flags: PublicFlags
): void {
  if (test.flag === undefined) return;
  const featureFlag = flags.featureFlags.find(f => f.id === test.flag);
  if (featureFlag?.defaultValue) {
    throw new Error(
      `${test.flag} is already public, so ${test.id}'s variant is the same as its control`
    );
  }
  const phasedFlag = flags.phasedFlags?.find(f => f.id === test.flag);
  if (
    phasedFlag &&
    phaseRank(phasedFlag.phases, test.value ?? null) <=
      phaseRank(phasedFlag.phases, phasedFlag.defaultPhase)
  ) {
    throw new Error(
      `${test.flag} is public at ${phasedFlag.defaultPhase}, so ${test.id}'s variant (${test.value}) is no newer than its control`
    );
  }
}

/**
 * Throws if another running test varies the same flag, as visitors in both
 * would be given two values for it.
 */
export function checkFlagFree(
  test: { id: string; flag?: string },
  running: readonly { id: string; flag?: string }[],
  env: string
): void {
  if (test.flag === undefined) return;
  const other = running.find(t => t.id !== test.id && t.flag === test.flag);
  if (other) {
    throw new Error(
      `${test.flag} already has a running beta test on ${env}, ${other.id}. Finish ${other.id} first, as only one beta test can run on a flag at a time.`
    );
  }
}

/**
 * Checks a new public value for a flag against the running tests that use
 * it. Throws if the new value is later than a test's variant, because visitors
 * in the variant would then get an older version than everyone else. Returns a
 * note if it's the same as the variant, because then the test has nothing left
 * to compare.
 */
export function checkPublicValue(
  file: TestsFile,
  flagId: string,
  newValue: string | null,
  phases?: readonly { id: string }[]
): string[] {
  return file.tests
    .filter(t => t.state === 'running' && t.flag === flagId)
    .flatMap(test => {
      if (
        phases &&
        phaseRank(phases, newValue) > phaseRank(phases, test.value ?? null)
      ) {
        throw new Error(
          `${test.id} is running with ${flagId}=${test.value} as its variant. Finish it with yarn finishTest before making a later phase public.`
        );
      }
      const reached = phases ? newValue === test.value : newValue === 'true';
      return reached
        ? [
            `${test.id}'s variant is now what everyone gets. Finish it with yarn finishTest.`,
          ]
        : [];
    });
}
