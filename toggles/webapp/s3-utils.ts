import {
  CloudFrontClient,
  CreateInvalidationCommand,
} from '@aws-sdk/client-cloudfront';
import {
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  PutObjectCommandOutput,
  S3Client,
} from '@aws-sdk/client-s3';
import { Readable } from 'stream';

import { getCreds } from '@weco/toggles/utils/aws';

import { TogglesResp } from '.';
import { TestsFile } from './betaTests';
import { bucket, key, region, testsKey } from './config';

// see: https://github.com/aws/aws-sdk-js-v3/issues/1877
async function streamToString(stream: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    stream.on('data', chunk => chunks.push(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
  });
}

export async function getTogglesObject(client: S3Client): Promise<TogglesResp> {
  const getObjectCommand = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  const { Body: body } = await client.send(getObjectCommand);

  const toggles: TogglesResp = JSON.parse(
    await streamToString(body as Readable)
  );

  return toggles;
}

export type TestsObject = { file: TestsFile; etag: string | undefined };

/** tests.json and its ETag, or an empty file before the first deploy. */
export async function getTestsObject(client: S3Client): Promise<TestsObject> {
  try {
    const { Body: body, ETag: etag } = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: testsKey })
    );
    return { file: JSON.parse(await streamToString(body as Readable)), etag };
  } catch (error) {
    if (error instanceof NoSuchKey)
      return { file: { tests: [] }, etag: undefined };
    throw error;
  }
}

/**
 * Writes tests.json only if nobody else has since it was read, so two
 * commands run at once can't lose a change.
 */
export async function putTestsObject(
  client: S3Client,
  { file, etag }: TestsObject
): Promise<void> {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: testsKey,
      Body: JSON.stringify(file, null, 2),
      ACL: 'public-read',
      ContentType: 'application/json',
      ...(etag ? { IfMatch: etag } : { IfNoneMatch: '*' }),
    })
  );
  await invalidate(testsKey);
}

async function invalidate(objectKey: string): Promise<void> {
  const credentials = await getCreds('experience', 'admin');
  const cloudFrontClient = new CloudFrontClient({ region, credentials });
  const command = new CreateInvalidationCommand({
    DistributionId: 'E34PPJX23D6HKG',
    InvalidationBatch: {
      Paths: { Items: [`/${objectKey}`], Quantity: 1 },
      CallerReference: `TogglesInvalidationCallerReference${Date.now()}`,
    },
  });
  const cloudFrontResponse = await cloudFrontClient.send(command);
  console.info(cloudFrontResponse);
}

export async function putTogglesObject(
  s3Client: S3Client,
  obj: TogglesResp
): Promise<PutObjectCommandOutput> {
  const putObjectCommand = new PutObjectCommand({
    Bucket: bucket,
    Key: `${key}`,
    Body: JSON.stringify(obj),
    ACL: 'public-read',
    ContentType: 'application/json',
  });

  const response = await s3Client.send(putObjectCommand);

  await invalidate(key);

  return response;
}
