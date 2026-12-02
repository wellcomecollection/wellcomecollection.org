import {
  Percentages,
  STAGE_CANARY_ID,
  TestsFile,
} from './beta-test-definitions';
import type { BetaTestDefinition } from './tests';

// One entry in the "tests" key of a KeyValueStore, as the request function
// reads it (cache/edge_lambdas/cloudfront_functions/beta-tests-request.ts)
export type StoreEntry = {
  id: string;
  version: number;
  enrolment: number;
  split: number;
  paths: string[];
  flag?: string;
  value?: string;
};

// Kept on the stage store so the stage check after each deploy can see
// assignment working. Matches cache/beta_tests.tf.
export const STAGE_CANARY: StoreEntry = {
  id: STAGE_CANARY_ID,
  version: 1,
  enrolment: 100,
  split: 50,
  paths: [],
};

// CloudFront's limit on a KeyValueStore value
export const STORE_VALUE_LIMIT = 1024;
// GA's limit on a parameter value, shared by the tests on a page
export const GA_VALUE_LIMIT = 100;
// What a test adds to the GA value besides its id: ".v999.variant,"
const GA_ENTRY_OVERHEAD = 14;

export const storeEntry = (
  test: BetaTestDefinition,
  percentages: Percentages
): StoreEntry => ({
  id: test.id,
  version: percentages.version,
  enrolment: percentages.enrolment,
  split: percentages.split,
  paths: [...test.paths],
  ...(test.flag !== undefined && { flag: test.flag, value: test.value }),
});

export const prodStoreValue = (file: TestsFile): StoreEntry[] =>
  file.tests.flatMap(t =>
    t.state === 'running' && t.running ? [storeEntry(t, t.running)] : []
  );

/** The canary first, then the stage entries, with no canary among them. */
export const withStageCanary = (entries: StoreEntry[]): StoreEntry[] => [
  STAGE_CANARY,
  ...entries.filter(e => e.id !== STAGE_CANARY.id),
];

export function checkStoreValue(entries: StoreEntry[]): void {
  const bytes = Buffer.byteLength(JSON.stringify(entries));
  if (bytes > STORE_VALUE_LIMIT) {
    throw new Error(
      `The running tests come to ${bytes} bytes, over the store's limit of ${STORE_VALUE_LIMIT}. Finish a test, or shorten some paths.`
    );
  }
}

const covers = (paths: readonly string[], page: string) =>
  paths.some(path => page === path || page.startsWith(`${path}/`));

/**
 * Throws if the tests that could be reported together on one page with `test`
 * would go over GA's limit on a parameter value. A page's tests are the ones
 * with a path at or above it, so the pages with the most tests are among the
 * test paths themselves.
 */
export function checkGaLength(test: StoreEntry, running: StoreEntry[]): void {
  const others = running.filter(r => r.id !== test.id);
  const pages = [...test.paths, ...others.flatMap(o => o.paths)].filter(page =>
    covers(test.paths, page)
  );
  for (const page of pages) {
    const together = [test, ...others.filter(o => covers(o.paths, page))];
    const length = together.reduce(
      (sum, t) => sum + t.id.length + GA_ENTRY_OVERHEAD,
      0
    );
    if (length > GA_VALUE_LIMIT) {
      throw new Error(
        `On ${page}, ${test.id} would be reported with ${together
          .slice(1)
          .map(t => t.id)
          .join(
            ', '
          )}, and together they could send ${length} characters to GA, over its limit of ${GA_VALUE_LIMIT}. Finish one of them, or use a shorter id.`
      );
    }
  }
}
