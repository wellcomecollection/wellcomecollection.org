import { S3Client } from '@aws-sdk/client-s3';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

import { describeTests, runCommand } from '@weco/toggles/beta-test-commands';
import {
  BetaTestDecision,
  DECISIONS,
} from '@weco/toggles/beta-test-definitions';
import { CommandInput } from '@weco/toggles/beta-test-state';
import { region } from '@weco/toggles/config';
import { Environment, ENVIRONMENTS, openStore } from '@weco/toggles/kvs';
import {
  getTestsObject,
  getTogglesObjectWithEtag,
  invalidateTestsObject,
  invalidateTogglesObject,
  putTestsObject,
  writeTogglesObject,
} from '@weco/toggles/s3-utils';
import { getCreds } from '@weco/toggles/utils/aws';

// Run as `yarn startTest`, `yarn rampTest`, `yarn changeTest`, `yarn
// finishTest` or `yarn showTests`, which pass the command first
async function run() {
  const [command, ...rest] = hideBin(process.argv);
  const argv = yargs(rest)
    .option('id', { type: 'string' })
    .option('env', { choices: ENVIRONMENTS })
    .option('ramp', { type: 'number' })
    .option('enrolment', { type: 'number' })
    .option('split', { type: 'number' })
    .option('reason', { type: 'string' })
    .option('decision', { choices: DECISIONS })
    .option('all', { type: 'boolean', default: false })
    .strict()
    .parseSync();

  const credentials = await getCreds('experience', 'developer');
  const s3 = new S3Client({ region, credentials });

  if (command === 'show') {
    const [{ file }, prod, stage] = await Promise.all([
      getTestsObject(s3),
      openStore('prod', credentials)
        .then(store => store.read())
        .then(value => value.entries),
      openStore('stage', credentials)
        .then(store => store.read())
        .then(value => value.entries),
    ]);
    console.info(
      describeTests(file, prod, stage, new Date(), argv.all).join('\n')
    );
    return;
  }

  if (!argv.id) throw new Error('Name the test with --id');
  if (!argv.env) throw new Error('Choose --env=stage or --env=prod');
  const env: Environment = argv.env;
  const id = argv.id;

  let input: CommandInput;
  switch (command) {
    case 'start':
      input = { command, id, ramp: argv.ramp };
      break;
    case 'ramp':
      input = { command, id };
      break;
    case 'change':
      if (!argv.reason) throw new Error('A change needs a --reason');
      input = {
        command,
        id,
        enrolment: argv.enrolment,
        split: argv.split,
        reason: argv.reason,
      };
      break;
    case 'finish':
      // Stage keeps no record, so only prod needs the decision
      if (env === 'prod' && !argv.decision) {
        throw new Error(`Give a --decision: ${DECISIONS.join(', ')}`);
      }
      input = {
        command,
        id,
        decision: (argv.decision ?? 'drop') as BetaTestDecision,
      };
      break;
    default:
      throw new Error(`Unknown command ${command}`);
  }

  await runCommand(
    {
      getTests: () => getTestsObject(s3),
      putTests: tests => putTestsObject(s3, tests),
      invalidateTests: invalidateTestsObject,
      getToggles: () => getTogglesObjectWithEtag(s3),
      putToggles: async (toggles, etag) => {
        await writeTogglesObject(s3, toggles, etag);
      },
      invalidateToggles: invalidateTogglesObject,
      openStore: storeEnv => openStore(storeEnv, credentials),
      log: message => console.info(message),
    },
    env,
    input,
    new Date().toISOString()
  );
}

run().catch(err => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
