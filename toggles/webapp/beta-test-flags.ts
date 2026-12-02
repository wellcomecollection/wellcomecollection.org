import type { TestsFile } from './beta-test-definitions';

type PublicFlags = {
  featureFlags: readonly { id: string; defaultValue: boolean }[];
  phasedFlags?: readonly {
    id: string;
    phases: readonly { id: string }[];
    defaultPhase: string | null;
  }[];
};

// A phase's place in its flag, with nothing public (null) below every phase
const phaseRank = (phases: readonly { id: string }[], phase: string | null) =>
  phases.findIndex(p => p.id === phase);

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
 * Checks a new public value for a flag against the running tests that vary
 * it. Throws if it moves past a test's variant, which would hold that
 * variant's visitors back, and returns a note when it reaches the variant,
 * which leaves the test nothing to compare.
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
