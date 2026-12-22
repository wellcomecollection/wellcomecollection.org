import { CloudFrontClient } from '@aws-sdk/client-cloudfront';
import {
  CloudFrontKeyValueStoreClient,
  DescribeKeyValueStoreCommand,
  GetKeyCommand,
  PutKeyCommand,
  ResourceNotFoundException,
} from '@aws-sdk/client-cloudfront-keyvaluestore';

import { openStore } from './kvs';

const credentials = {
  accessKeyId: 'TEST',
  secretAccessKey: 'TEST',
  sessionToken: 'TEST',
};
const ARN = 'arn:test:key-value-store/beta-tests-stage';
const entry = {
  id: 'testOne',
  version: 1,
  enrolment: 100,
  split: 50,
  paths: ['/works'],
};

jest
  .spyOn(CloudFrontClient.prototype, 'send')
  .mockImplementation(async () => ({ KeyValueStore: { ARN } }));

const storeSend = jest.spyOn(CloudFrontKeyValueStoreClient.prototype, 'send');

const commandsSent = () =>
  storeSend.mock.calls.map(([command]) => command.constructor.name);

beforeEach(() => storeSend.mockReset());

describe('a beta test store', () => {
  it('takes the ETag before the value, so a write after another fails', async () => {
    storeSend.mockImplementation(async (command: unknown) =>
      command instanceof DescribeKeyValueStoreCommand
        ? { ETag: 'E1' }
        : { Value: JSON.stringify([entry]) }
    );
    const store = await openStore('stage', credentials);
    expect(await store.read()).toEqual({ entries: [entry], etag: 'E1' });
    expect(commandsSent()).toEqual([
      'DescribeKeyValueStoreCommand',
      'GetKeyCommand',
    ]);
  });

  it('reads a missing tests key as no tests', async () => {
    storeSend.mockImplementation(async (command: unknown) => {
      if (command instanceof GetKeyCommand) {
        throw new ResourceNotFoundException({
          message: 'missing',
          $metadata: {},
        });
      }
      return { ETag: 'E1' };
    });
    const store = await openStore('prod', credentials);
    expect(await store.read()).toEqual({ entries: [], etag: 'E1' });
  });

  it('writes the tests key with the ETag it was given', async () => {
    storeSend.mockImplementation(async () => ({}));
    const store = await openStore('stage', credentials);
    await store.write([entry], 'E1');
    const [command] = storeSend.mock.calls[0] as unknown as [PutKeyCommand];
    expect(command).toBeInstanceOf(PutKeyCommand);
    expect(command.input).toEqual({
      KvsARN: ARN,
      Key: 'tests',
      Value: JSON.stringify([entry]),
      IfMatch: 'E1',
    });
  });
});

describe("the store client's SigV4A signer", () => {
  // The store API only accepts SigV4A, which kvs.ts adds by importing
  // @aws-sdk/signature-v4a. With two copies of @smithy/signature-v4 in the
  // lockfile the signer is added to one and the client looks in the other, and
  // every store call fails with "Neither CRT nor JS SigV4a implementation is
  // available"
  it('signs a store request', async () => {
    storeSend.mockRestore();
    const client = new CloudFrontKeyValueStoreClient({
      region: 'us-east-1',
      credentials,
    });
    let authorization: string | undefined;
    client.middlewareStack.addRelativeTo(
      () => async (args: { request: unknown }) => {
        const { headers } = args.request as { headers: Record<string, string> };
        authorization = headers.authorization;
        throw new Error('not sent');
      },
      { relation: 'after', toMiddleware: 'httpSigningMiddleware' }
    );

    await expect(
      client.send(
        new GetKeyCommand({
          KvsARN:
            'arn:aws:cloudfront::000000000000:key-value-store/00000000-0000-0000-0000-000000000000',
          Key: 'tests',
        })
      )
    ).rejects.toThrow('not sent');
    expect(authorization).toMatch(/^AWS4-ECDSA-P256-SHA256 /);
  });
});
