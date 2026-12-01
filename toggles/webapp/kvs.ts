import {
  CloudFrontClient,
  DescribeKeyValueStoreCommand as DescribeStoreByName,
} from '@aws-sdk/client-cloudfront';
import {
  CloudFrontKeyValueStoreClient,
  DescribeKeyValueStoreCommand,
  GetKeyCommand,
  PutKeyCommand,
  ResourceNotFoundException,
} from '@aws-sdk/client-cloudfront-keyvaluestore';
// The store API is signed with SigV4A, which the client can't do on its own
import '@aws-sdk/signature-v4a';

import type { StoreEntry } from './betaTests';

export type Environment = 'stage' | 'prod';
export const ENVIRONMENTS: readonly Environment[] = ['stage', 'prod'];

type Credentials = {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken: string;
};

// The key the request function reads
const TESTS_KEY = 'tests';

export type Store = {
  read: () => Promise<StoreEntry[]>;
  write: (entries: StoreEntry[]) => Promise<void>;
};

/** The beta-tests-ENV store made by cache/beta_tests.tf. */
export async function openStore(
  env: Environment,
  credentials: Credentials
): Promise<Store> {
  const cloudFront = new CloudFrontClient({ region: 'us-east-1', credentials });
  const { KeyValueStore } = await cloudFront.send(
    new DescribeStoreByName({ Name: `beta-tests-${env}` })
  );
  const arn = KeyValueStore?.ARN;
  if (!arn) throw new Error(`No KeyValueStore called beta-tests-${env}`);

  const client = new CloudFrontKeyValueStoreClient({
    region: 'us-east-1',
    credentials,
  });

  return {
    read: async () => {
      try {
        const { Value } = await client.send(
          new GetKeyCommand({ KvsARN: arn, Key: TESTS_KEY })
        );
        return Value ? JSON.parse(Value) : [];
      } catch (error) {
        if (error instanceof ResourceNotFoundException) return [];
        throw error;
      }
    },
    write: async entries => {
      // Every write must name the store's current ETag
      const { ETag } = await client.send(
        new DescribeKeyValueStoreCommand({ KvsARN: arn })
      );
      await client.send(
        new PutKeyCommand({
          KvsARN: arn,
          Key: TESTS_KEY,
          Value: JSON.stringify(entries),
          IfMatch: ETag,
        })
      );
    },
  };
}
