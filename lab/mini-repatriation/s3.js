// One place that builds an S3 client from environment variables, so the same code talks to
// AWS S3, Google Cloud Storage (S3 interoperability mode), MinIO or any S3-compatible store.
import { S3Client } from '@aws-sdk/client-s3';

export function s3FromEnv(prefix = 'S3') {
  const env = (k, d) => process.env[`${prefix}_${k}`] ?? d;
  const endpoint = env('ENDPOINT'); // unset = real AWS S3
  return {
    bucket: env('BUCKET', 'attachments'),
    client: new S3Client({
      region: env('REGION', 'us-east-1'),
      endpoint,
      forcePathStyle: Boolean(endpoint), // MinIO and most self-hosted stores need path-style URLs
      credentials: {
        accessKeyId: env('ACCESS_KEY_ID', 'minioadmin'),
        secretAccessKey: env('SECRET_ACCESS_KEY', 'minioadmin'),
        sessionToken: env('SESSION_TOKEN'), // only for temporary credentials (keys starting with ASIA)
      },
    }),
  };
}
