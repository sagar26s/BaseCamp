// Checks that the keys, region and bucket in .env really work before the experiment starts,
// and turns AWS error codes into instructions a person can act on.
//   node scripts/lab.mjs preflight
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { LabError } from './env.mjs';

export function awsClient({ aws }) {
  return new S3Client({
    region: aws.region,
    ...(aws.testEndpoint ? { endpoint: aws.testEndpoint, forcePathStyle: true } : {}),
    credentials: { accessKeyId: aws.accessKeyId, secretAccessKey: aws.secretAccessKey, sessionToken: aws.sessionToken || undefined },
    maxAttempts: 2,
  });
}

/** Turn an S3 SDK error into a sentence that says what is wrong and how to fix it. */
export function explainS3Error(err, { aws }, action) {
  const code = err?.Code || (typeof err?.code === 'string' ? err.code : '') || err?.cause?.code || err?.name || 'Unknown';
  const status = err?.$metadata?.httpStatusCode;
  const headers = err?.$response?.headers ?? {};
  const realRegion = headers['x-amz-bucket-region'] || err?.Region || (String(err?.message).match(/expecting '([a-z0-9-]+)'/) || [])[1];
  const where = `bucket "${aws.bucket}" in region ${aws.region}`;
  const base = `${action} failed (${code}${status ? `, HTTP ${status}` : ''}).`;

  if (code === 'InvalidAccessKeyId')
    return `${base}\nAWS does not recognise AWS_ACCESS_KEY_ID ${aws.accessKeyId.slice(0, 4)}... Copy it again from IAM > Users > your user > Security credentials, or create a new access key. (Keys you deleted or made inactive stop working.)`;
  if (code === 'SignatureDoesNotMatch')
    return `${base}\nThe access key ID is right but AWS_SECRET_ACCESS_KEY is wrong. Paste the secret again (no spaces or quotes). If you lost it, create a new access key in IAM.`;
  if (code === 'InvalidToken' || code === 'ExpiredToken')
    return `${base}\nAWS_SESSION_TOKEN is missing, wrong or expired. Temporary credentials expire after a few hours: get fresh ones.`;
  if (code === 'RequestTimeTooSkewed')
    return `${base}\nYour computer's clock is wrong. Turn on "Set time automatically" in your OS settings and run again.`;
  if (code === 'NoSuchBucket' || (status === 404 && !String(code).includes('Key')))
    return `${base}\nThere is no bucket called "${aws.bucket}". Check LAB_BUCKET in .env against the name in the S3 console (exact spelling, lowercase).`;
  if (code === 'PermanentRedirect' || code === 'AuthorizationHeaderMalformed' || code === 'IllegalLocationConstraintException' || status === 301)
    return `${base}\nThe bucket exists but is not in ${aws.region}.${realRegion ? ` It is in ${realRegion}: set AWS_REGION=${realRegion} in .env.` : ' Set AWS_REGION in .env to the region shown next to the bucket in the S3 console.'}`;
  if (code === 'AccessDenied' || code === 'Forbidden' || status === 403)
    return `${base}\nThe keys work, but this IAM user is not allowed to do this on ${where}. Usually: (1) the policy names a different bucket or folder, or is missing an action: paste the policy from DHARM-GUIDE.md step 3 again with your bucket name in every place (and LAB_PREFIX left as mini-repatriation-lab/); or (2) the bucket belongs to another AWS account.`;
  if (['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'TimeoutError'].includes(code))
    return `${base}\nCould not reach AWS (${code}). Check your internet connection. Campus Wi-Fi or a proxy/VPN may block it; try a phone hotspot.`;
  return `${base}\n${err?.message ?? err}`;
}

async function step(label, fn, cfg) {
  process.stdout.write(`  - ${label} ... `);
  try {
    const r = await fn();
    console.log('ok');
    return r;
  } catch (err) {
    console.log('FAILED');
    throw new LabError(explainS3Error(err, cfg, label));
  }
}

/** Returns the keys already under the lab prefix (so the runner can refuse to mix runs). */
export async function preflight(cfg) {
  const { aws } = cfg;
  const s3 = awsClient(cfg);
  console.log(`Preflight: checking s3://${aws.bucket}/${aws.prefix} in ${aws.region}`);

  const existing = await step(
    `list objects under ${aws.prefix} (s3:ListBucket)`,
    async () => {
      const r = await s3.send(new ListObjectsV2Command({ Bucket: aws.bucket, Prefix: aws.prefix, MaxKeys: 1000 }));
      return { count: r.KeyCount ?? 0, more: Boolean(r.IsTruncated) };
    },
    cfg,
  );
  const key = `${aws.prefix}_preflight/check-${Date.now()}.txt`;
  const text = `mini-repatriation preflight ${new Date().toISOString()}`;
  await step('upload a test file (s3:PutObject)', () => s3.send(new PutObjectCommand({ Bucket: aws.bucket, Key: key, Body: text })), cfg);
  await step(
    'read it back (s3:GetObject)',
    async () => {
      const r = await s3.send(new GetObjectCommand({ Bucket: aws.bucket, Key: key }));
      const got = await r.Body.transformToString();
      if (got !== text) throw new Error('the file read back did not match what was uploaded');
    },
    cfg,
  );
  await step('delete it (s3:DeleteObject)', () => s3.send(new DeleteObjectCommand({ Bucket: aws.bucket, Key: key })), cfg);

  if (cfg.owned) {
    const { S3Client: C, HeadBucketCommand, CreateBucketCommand } = await import('@aws-sdk/client-s3');
    const o = cfg.owned;
    const own = new C({ region: 'us-east-1', endpoint: o.endpoint, forcePathStyle: true, credentials: { accessKeyId: o.accessKeyId, secretAccessKey: o.secretAccessKey }, maxAttempts: 1 });
    process.stdout.write(`  - reach owned storage at ${o.endpoint} (bucket ${o.bucket}) ... `);
    try {
      await own.send(new HeadBucketCommand({ Bucket: o.bucket })).catch(async (e) => {
        if (e?.$metadata?.httpStatusCode === 404) return own.send(new CreateBucketCommand({ Bucket: o.bucket }));
        throw e;
      });
      console.log('ok');
    } catch (err) {
      console.log('FAILED');
      throw new LabError(
        `Could not use owned storage at ${o.endpoint} (${err?.code || err?.cause?.code || err?.Code || err?.name || err}).\n` +
          'Is the store running and reachable from this machine, and are OWNED_ACCESS_KEY_ID / OWNED_SECRET_ACCESS_KEY right?\n' +
          'For MinIO in Docker on this machine, use --minio instead of OWNED_ENDPOINT (the lab starts it for you).\n' +
          'Or remove OWNED_ENDPOINT from .env to use the built-in local store (no Docker needed).',
      );
    }
  }
  return existing;
}
