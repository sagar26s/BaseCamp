// Deletes the objects this lab put in S3, so nothing is left to bill.
// Only keys under LAB_PREFIX are touched. Anything outside the prefix is never deleted.
// With { deleteBucket: true } (./lab.sh cleanup --delete-bucket) the bucket is deleted too, but only if it is
// then completely empty, so a bucket holding other data is never removed.
//   node scripts/lab.mjs cleanup [--delete-bucket]
import { DeleteBucketCommand, DeleteObjectsCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { LabError } from './env.mjs';
import { awsClient, explainS3Error } from './preflight.mjs';

export async function cleanup(cfg, { deleteBucket = false } = {}) {
  const { aws } = cfg;
  // Belt and braces: env.mjs already guarantees this, but never run with an empty prefix.
  if (!aws.prefix || aws.prefix === '/' || !aws.prefix.endsWith('/')) throw new LabError('Refusing to clean up: LAB_PREFIX must be a folder such as mini-repatriation-lab/.');
  const s3 = awsClient(cfg);
  console.log(`Cleanup: deleting objects under s3://${aws.bucket}/${aws.prefix}${deleteBucket ? ', then the bucket if it is empty' : ' (the bucket itself is kept)'}`);

  let deleted = 0;
  let bytes = 0;
  const failed = [];
  try {
    // Delete in batches of up to 1000. Each round lists from the start of the prefix again,
    // because deleted keys disappear from the listing. Stop if any delete fails, so we never loop forever.
    for (;;) {
      const page = await s3.send(new ListObjectsV2Command({ Bucket: aws.bucket, Prefix: aws.prefix, MaxKeys: 1000 }));
      const keys = (page.Contents ?? []).filter((o) => o.Key.startsWith(aws.prefix));
      if (!keys.length) break;
      const r = await s3.send(
        new DeleteObjectsCommand({ Bucket: aws.bucket, Delete: { Objects: keys.map((o) => ({ Key: o.Key })), Quiet: true } }),
      );
      const failedKeys = new Set((r.Errors ?? []).map((e) => e.Key));
      for (const e of r.Errors ?? []) failed.push(`${e.Key}: ${e.Code}`);
      for (const o of keys) if (!failedKeys.has(o.Key)) { deleted++; bytes += o.Size ?? 0; }
      process.stdout.write(`  deleted ${deleted} objects so far\r`);
      if (failed.length) break;
    }
  } catch (err) {
    throw new LabError(explainS3Error(err, cfg, 'Cleanup'));
  }

  const left = await s3.send(new ListObjectsV2Command({ Bucket: aws.bucket, Prefix: aws.prefix, MaxKeys: 1 }));
  console.log(`\nCleanup done: deleted ${deleted} objects (${(bytes / 1e6).toFixed(1)} MB). Objects left under the prefix: ${left.KeyCount ?? 0}.`);
  if (failed.length) {
    console.log(`Could not delete ${failed.length} objects, for example:\n  ${failed.slice(0, 5).join('\n  ')}`);
    console.log('Check the IAM policy allows s3:DeleteObject on the bucket.');
  }
  let bucketDeleted = false;
  if (deleteBucket && !failed.length) {
    let rest;
    try {
      rest = await s3.send(new ListObjectsV2Command({ Bucket: aws.bucket, MaxKeys: 1 }));
    } catch (err) {
      throw new LabError(explainS3Error(err, cfg, 'Checking the bucket is empty'));
    }
    if ((rest.KeyCount ?? (rest.Contents ?? []).length) > 0) {
      console.log(`Bucket "${aws.bucket}" still holds files outside ${aws.prefix}, so it was NOT deleted. Delete it in the S3 console if you are sure.`);
    } else {
      try {
        await s3.send(new DeleteBucketCommand({ Bucket: aws.bucket }));
        bucketDeleted = true;
        console.log(`Deleted the empty bucket "${aws.bucket}".`);
      } catch (err) {
        const code = err?.Code || err?.name;
        if (code === 'AccessDenied' || err?.$metadata?.httpStatusCode === 403)
          console.log(`Not allowed to delete the bucket (the IAM policy has no s3:DeleteBucket). It is empty and costs nothing; delete it in the S3 console: select "${aws.bucket}" > Delete.`);
        else if (code === 'BucketNotEmpty')
          console.log('The bucket still has old object versions (versioning is on). Use "Empty" then "Delete" on the bucket in the S3 console.');
        else throw new LabError(explainS3Error(err, cfg, 'Deleting the bucket'));
      }
    }
  }
  return { deleted, bytes, left: left.KeyCount ?? 0, failed: failed.length, bucketDeleted };
}
