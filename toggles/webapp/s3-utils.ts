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
import { TestsFile } from './beta-test-definitions';
import { bucket, region, TESTS_OBJECT_KEY, TOGGLES_OBJECT_KEY } from './config';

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
    Key: TOGGLES_OBJECT_KEY,
  });

  const { Body: body } = await client.send(getObjectCommand);

  const toggles: TogglesResp = JSON.parse(
    await streamToString(body as Readable)
  );

  return toggles;
}

/** toggles.json and its ETag, for a write that fails if anyone else has written since. */
export async function getTogglesObjectWithEtag(
  client: S3Client
): Promise<{ toggles: TogglesResp; etag: string | undefined }> {
  const { Body: body, ETag: etag } = await client.send(
    new GetObjectCommand({ Bucket: bucket, Key: TOGGLES_OBJECT_KEY })
  );
  return { toggles: JSON.parse(await streamToString(body as Readable)), etag };
}

export type TestsObject = { file: TestsFile; etag: string | undefined };

/** tests.json and its ETag, or an empty file before the first deploy. */
export async function getTestsObject(client: S3Client): Promise<TestsObject> {
  try {
    const { Body: body, ETag: etag } = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: TESTS_OBJECT_KEY })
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
      Key: TESTS_OBJECT_KEY,
      Body: JSON.stringify(file, null, 2),
      ACL: 'public-read',
      ContentType: 'application/json',
      ...(etag ? { IfMatch: etag } : { IfNoneMatch: '*' }),
    })
  );
}

/**
 * Clears tests.json from the toggles CloudFront cache. A failure is reported
 * rather than thrown, as the write has already happened and the next command
 * invalidates again.
 */
export async function invalidateTestsObject(): Promise<void> {
  await invalidateReporting(TESTS_OBJECT_KEY);
}

/** Clears toggles.json, reporting a failure as invalidateTestsObject does. */
export async function invalidateTogglesObject(): Promise<void> {
  await invalidateReporting(TOGGLES_OBJECT_KEY);
}

async function invalidateReporting(objectKey: string): Promise<void> {
  try {
    await invalidate(objectKey);
  } catch (error) {
    console.warn(
      `${objectKey} is written, but its CloudFront invalidation failed, so the old copy may be served for a while: ${error}`
    );
  }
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

// With an etag, the write fails if toggles.json has changed since it was read
export async function putTogglesObject(
  s3Client: S3Client,
  obj: TogglesResp,
  etag?: string
): Promise<PutObjectCommandOutput> {
  const response = await writeTogglesObject(s3Client, obj, etag);
  await invalidate(TOGGLES_OBJECT_KEY);
  return response;
}

/** As putTogglesObject, but leaves the invalidation to its own step. */
export async function writeTogglesObject(
  s3Client: S3Client,
  obj: TogglesResp,
  etag?: string
): Promise<PutObjectCommandOutput> {
  return s3Client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: TOGGLES_OBJECT_KEY,
      Body: JSON.stringify(obj),
      ACL: 'public-read',
      ContentType: 'application/json',
      ...(etag && { IfMatch: etag }),
    })
  );
}
