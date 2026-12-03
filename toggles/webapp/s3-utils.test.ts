import { CloudFrontClient } from '@aws-sdk/client-cloudfront';
import {
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Readable } from 'stream';

import {
  getTestsObject,
  getTogglesObjectWithEtag,
  invalidateTestsObject,
  putTestsObject,
  putTogglesObject,
  writeTogglesObject,
} from './s3-utils';

jest.mock('@weco/toggles/utils/aws', () => ({
  getCreds: async () => ({
    accessKeyId: 'TEST',
    secretAccessKey: 'TEST',
    sessionToken: 'TEST',
  }),
}));

const invalidations = jest
  .spyOn(CloudFrontClient.prototype, 'send')
  .mockImplementation(async () => ({}));

const body = (value: unknown) =>
  Readable.from([Buffer.from(JSON.stringify(value))]);

const clientSending = (respond: (command: unknown) => unknown) => {
  const send = jest.fn(async (command: unknown) => respond(command));
  return { client: { send } as unknown as S3Client, send };
};

beforeEach(() => invalidations.mockClear());

describe('getTestsObject', () => {
  it('returns tests.json with its ETag', async () => {
    const { client, send } = clientSending(() => ({
      Body: body({ tests: [] }),
      ETag: '"1"',
    }));
    expect(await getTestsObject(client)).toEqual({
      file: { tests: [] },
      etag: '"1"',
    });
    const [command] = send.mock.calls[0] as [GetObjectCommand];
    expect(command.input.Key).toBe('tests.json');
  });

  it('reads a missing tests.json as empty, before the first deploy', async () => {
    const { client } = clientSending(() => {
      throw new NoSuchKey({ message: 'missing', $metadata: {} });
    });
    expect(await getTestsObject(client)).toEqual({
      file: { tests: [] },
      etag: undefined,
    });
  });

  it('throws any other error', async () => {
    const { client } = clientSending(() => {
      throw new Error('AccessDenied');
    });
    await expect(getTestsObject(client)).rejects.toThrow('AccessDenied');
  });
});

describe('putTestsObject', () => {
  const putInput = async (etag: string | undefined) => {
    const { client, send } = clientSending(() => ({}));
    await putTestsObject(client, { file: { tests: [] }, etag });
    return (send.mock.calls[0] as [PutObjectCommand])[0].input;
  };

  it('writes only if tests.json is unchanged since it was read', async () => {
    const input = await putInput('"1"');
    expect(input).toMatchObject({
      Key: 'tests.json',
      ACL: 'public-read',
      IfMatch: '"1"',
    });
    expect(input.IfNoneMatch).toBeUndefined();
  });

  it('writes only if tests.json still doesn’t exist, when there was none', async () => {
    const input = await putInput(undefined);
    expect(input.IfNoneMatch).toBe('*');
    expect(input.IfMatch).toBeUndefined();
  });

  it('leaves the invalidation to its own step', async () => {
    await putInput('"1"');
    expect(invalidations).not.toHaveBeenCalled();
  });
});

describe('invalidateTestsObject', () => {
  it('reports a failed invalidation rather than throwing', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    invalidations.mockImplementationOnce(async () => {
      throw new Error('Throttled');
    });
    await expect(invalidateTestsObject()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Throttled'));
    warn.mockRestore();
  });
});

describe('toggles.json', () => {
  it('is read with its ETag, and written only if that still matches', async () => {
    const toggles = { featureFlags: [], tests: [], modes: [] };
    const { client, send } = clientSending(command =>
      command instanceof GetObjectCommand
        ? { Body: body(toggles), ETag: '"t"' }
        : { $metadata: { httpStatusCode: 200 } }
    );
    const read = await getTogglesObjectWithEtag(client);
    expect(read).toEqual({ toggles, etag: '"t"' });
    jest.spyOn(console, 'info').mockImplementation(() => {});
    await putTogglesObject(client, toggles, read.etag);
    const [command] = send.mock.calls[1] as [PutObjectCommand];
    expect(command.input.IfMatch).toBe('"t"');
  });

  it('can be written without invalidating, so the caller invalidates as its own step', async () => {
    const { client } = clientSending(() => ({
      $metadata: { httpStatusCode: 200 },
    }));
    await writeTogglesObject(client, {
      featureFlags: [],
      tests: [],
      modes: [],
    });
    expect(invalidations).not.toHaveBeenCalled();
  });
});
