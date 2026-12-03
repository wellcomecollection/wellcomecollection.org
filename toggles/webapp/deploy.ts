import { S3Client } from '@aws-sdk/client-s3';
import { info } from 'console';

import { TogglesResp } from '.';
import {
  checkFinishedIdsFree,
  listedTests,
  validateDefinitions,
  withDefinitions,
} from './beta-test-definitions';
import { dateActivatedFor, dateCreatedFor } from './lifecycleDates';
import {
  getTestsObject,
  getTogglesObjectWithEtag,
  invalidateTestsObject,
  putTestsObject,
  putTogglesObject,
} from './s3-utils';
import tests, { BetaTestDefinition } from './tests';
import localToggles, {
  FeatureFlagDefinition,
  PhasedFlagDefinition,
  PublishedFeatureFlag,
  PublishedPhasedFlag,
} from './toggles';

export const withDefaultValuesUnmodified = (
  publishedToggles: PublishedFeatureFlag[],
  definitions: FeatureFlagDefinition[]
): PublishedFeatureFlag[] => {
  /**
   * We don't deploy over the defaultValue as this can be set manually by
   * updating the toggle via setDefaultValueFor.  We want to make updating
   * the default value of a toggle an explicit action.
   *
   * If we have turned a toggle off manually - we expect it to remain
   * off even after a deploy.
   *
   */
  return definitions.map(toggle => {
    const matchingToggle = publishedToggles.find(({ id }) => id === toggle.id);
    const isNew = typeof matchingToggle === 'undefined';

    if (!isNew && matchingToggle.defaultValue !== toggle.initialValue) {
      info(
        `${toggle.id}: the published value is ${matchingToggle.defaultValue} and will not be replaced`
      );
      info(`If you want to update the published value, run:`);
      info(`    yarn setDefaultValueFor --${toggle.id}=${toggle.initialValue}`);
      info('');
    }

    const defaultValue = isNew
      ? toggle.initialValue
      : matchingToggle.defaultValue;

    const isExperimental = toggle.type === 'experimental';
    const dateCreated = dateCreatedFor(
      isExperimental,
      matchingToggle?.dateCreated
    );
    const dateActivated = dateActivatedFor(
      isExperimental,
      defaultValue,
      matchingToggle?.dateActivated
    );

    const { initialValue, ...otherFields } = toggle;

    return {
      ...otherFields,
      defaultValue,
      // Omit rather than set undefined, so a non-experimental toggle's
      // published shape doesn't carry these keys at all.
      ...(dateCreated !== undefined && { dateCreated }),
      ...(dateActivated !== undefined && { dateActivated }),
    };
  });
};

export const withDefaultPhaseUnmodified = (
  publishedPhasedFlags: PublishedPhasedFlag[],
  definitions: PhasedFlagDefinition[]
): PublishedPhasedFlag[] => {
  /**
   * Same reasoning as withDefaultValuesUnmodified: defaultPhase is only ever
   * set explicitly (via setDefaultValueFor), never by deploying over it. A
   * brand new phased flag starts at its initialPhase if it has one, otherwise
   * with nothing public (null).
   */
  return definitions.map(flag => {
    const matchingFlag = publishedPhasedFlags.find(({ id }) => id === flag.id);
    const isNew = typeof matchingFlag === 'undefined';

    if (
      isNew &&
      flag.initialPhase !== undefined &&
      !flag.phases.some(phase => phase.id === flag.initialPhase)
    ) {
      throw new Error(
        `${flag.id}: initialPhase "${flag.initialPhase}" isn't one of this flag's phases (${flag.phases.map(phase => phase.id).join(', ')}).`
      );
    }

    const defaultPhase = isNew
      ? (flag.initialPhase ?? null)
      : matchingFlag.defaultPhase;

    if (
      !isNew &&
      defaultPhase !== null &&
      !flag.phases.some(phase => phase.id === defaultPhase)
    ) {
      info(
        `${flag.id}: the published defaultPhase "${defaultPhase}" is no longer in this flag's phases list.`
      );
      info(`If that phase graduated, update the default phase manually.`);
      info('');
    }

    const isExperimental = flag.type === 'experimental';
    const dateCreated = dateCreatedFor(
      isExperimental,
      matchingFlag?.dateCreated
    );
    const dateActivated = dateActivatedFor(
      isExperimental,
      defaultPhase !== null,
      matchingFlag?.dateActivated
    );

    const { initialPhase, ...otherFields } = flag;

    return {
      ...otherFields,
      defaultPhase,
      // Omit rather than set undefined, so a non-experimental flag's
      // published shape doesn't carry these keys at all.
      ...(dateCreated !== undefined && { dateCreated }),
      ...(dateActivated !== undefined && { dateActivated }),
    };
  });
};

export async function deploy(client: S3Client): Promise<void> {
  // Widened, as an empty `as const` list has items of type never
  const localTests: readonly BetaTestDefinition[] = tests;
  // Check for duplicate IDs across feature flags, phased flags, tests, and modes
  const allIds = [
    ...localToggles.featureFlags.map(f => f.id),
    ...localToggles.phasedFlags.map((f: PhasedFlagDefinition) => f.id),
    ...localTests.map(t => t.id),
    ...localToggles.modes.map(m => m.id),
  ];
  const duplicates = allIds.filter((id, index) => allIds.indexOf(id) !== index);
  if (duplicates.length > 0) {
    throw new Error(
      `Duplicate toggle IDs found across feature flags, phased flags, tests, and modes: ${duplicates.join(', ')}. ` +
        `All IDs must be unique because they share the toggle_ cookie prefix.`
    );
  }

  const { toggles: remoteToggles, etag: togglesEtag } =
    await getTogglesObjectWithEtag(client);
  const remoteFeatureFlags = remoteToggles.featureFlags ?? [];
  const remotePhasedFlags = remoteToggles.phasedFlags ?? [];

  const featureFlagsToDeploy = withDefaultValuesUnmodified(remoteFeatureFlags, [
    ...localToggles.featureFlags,
  ]);
  const phasedFlagsToDeploy = withDefaultPhaseUnmodified(remotePhasedFlags, [
    ...localToggles.phasedFlags,
  ]);

  validateDefinitions(localTests, localToggles);
  const published = await getTestsObject(client);
  checkFinishedIdsFree(published.file, [
    ...localToggles.featureFlags.map(f => f.id),
    ...localToggles.phasedFlags.map((f: PhasedFlagDefinition) => f.id),
    ...localToggles.modes.map(m => m.id),
  ]);
  const testsToDeploy = withDefinitions(
    published.file,
    localTests,
    new Date().toISOString()
  );

  const toggles: TogglesResp = {
    featureFlags: featureFlagsToDeploy,
    phasedFlags: phasedFlagsToDeploy,
    tests: listedTests(testsToDeploy),
    // Spread to convert from readonly (due to `as const` in the config, which
    // gives us literal ModeId types) to a mutable array for the response type.
    modes: [...localToggles.modes],
  };

  // tests.json first, so toggles.json never lists a test it doesn't record.
  // Written when missing too, so the first deploy publishes it with no tests.
  if (
    published.etag === undefined ||
    JSON.stringify(testsToDeploy) !== JSON.stringify(published.file)
  ) {
    await putTestsObject(client, { file: testsToDeploy, etag: published.etag });
  }
  // Every deploy, so a repeat run retries an invalidation that failed
  await invalidateTestsObject();

  // Fails if a test command has changed toggles.json since it was read
  const { $metadata: putObjectResponseMetadata } = await putTogglesObject(
    client,
    toggles,
    togglesEtag
  );

  if (putObjectResponseMetadata.httpStatusCode === 200) {
    console.info(`Success!`);
  } else {
    throw new Error(`Error putting toggles in S3 ${putObjectResponseMetadata}`);
  }
}
