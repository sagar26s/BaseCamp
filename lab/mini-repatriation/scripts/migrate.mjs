// Copy every object from SRC_* to DST_* and prove nothing was lost — the same three steps
// 37signals used to move petabytes off S3: take an inventory, copy, then verify before deleting.
//   SRC_ENDPOINT=... SRC_BUCKET=... DST_ENDPOINT=... DST_BUCKET=... node scripts/migrate.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { s3FromEnv } from '../s3.js';

const src = s3FromEnv('SRC');
const dst = s3FromEnv('DST');
const concurrency = Number(process.env.CONCURRENCY ?? 16);
const srcPrefix = process.env.SRC_PREFIX || undefined; // optional: only move keys under this prefix
const egressPerGB = Number(process.env.EGRESS_PER_GB ?? 0.09); // what the source cloud would charge to read the data out

async function* listAll({ client, bucket }) {
  let token;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: srcPrefix, ContinuationToken: token }));
    for (const o of page.Contents ?? []) yield o;
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
}

async function readAll(client, bucket, key) {
  const obj = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  const chunks = [];
  for await (const c of obj.Body) chunks.push(c);
  return Buffer.concat(chunks);
}

const md5 = (b) => createHash('md5').update(b).digest('hex');

async function ensureBucket({ client, bucket }) {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

export async function migrate() {
  const t0 = performance.now();
  // 1. Inventory
  const inventory = [];
  for await (const o of listAll(src)) inventory.push({ key: o.Key, size: o.Size });
  const bytes = inventory.reduce((s, o) => s + o.size, 0);
  await ensureBucket(dst);

  // 2. Copy (hash each object on the way through)
  const hashes = new Map();
  await pool(inventory, concurrency, async (o) => {
    const body = await readAll(src.client, src.bucket, o.key);
    hashes.set(o.key, md5(body));
    await dst.client.send(new PutObjectCommand({ Bucket: dst.bucket, Key: o.key, Body: body }));
  });
  const tCopy = performance.now();

  // 3. Verify: re-read every object from the destination and compare hashes
  const mismatches = [];
  await pool(inventory, concurrency, async (o) => {
    const body = await readAll(dst.client, dst.bucket, o.key);
    if (md5(body) !== hashes.get(o.key) || body.length !== o.size) mismatches.push(o.key);
  });
  const tVerify = performance.now();

  const copySeconds = (tCopy - t0) / 1000;
  const report = {
    objects: inventory.length,
    bytes,
    copySeconds: +copySeconds.toFixed(2),
    verifySeconds: +((tVerify - tCopy) / 1000).toFixed(2),
    throughputMBps: +(bytes / 1e6 / copySeconds).toFixed(1),
    mismatches: mismatches.length,
    safeToDeleteSource: mismatches.length === 0,
    egressFeeIfNotWaived: +((bytes / 1e9) * egressPerGB).toFixed(4),
  };
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await migrate();
  console.log(JSON.stringify(r, null, 2));
  if (process.env.REPORT) writeFileSync(process.env.REPORT, JSON.stringify(r, null, 2));
  process.exit(r.mismatches ? 1 : 0);
}
