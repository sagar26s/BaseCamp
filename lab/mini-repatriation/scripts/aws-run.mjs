// The real experiment, in one go: the same steps as local-demo.mjs, but "the cloud" is a real
// AWS S3 bucket. Writes results/lab-aws.json in exactly the same shape as results/lab-local.json.
//   1. seed the bucket (under LAB_PREFIX) with attachments of mixed sizes
//   2. run the attachments service against S3 and benchmark it          -> benchBeforeOnCloud
//   3. migrate: inventory, copy with MD5, re-read and verify             -> migration
//   4. switch the service to owned storage (config only) and benchmark   -> benchAfterOnOwned
//   5. cost comparison (S3 bill for this run, monthly S3 vs owned, projection) -> cost (extra key)
// "Owned storage" is a built-in local S3-compatible store (no Docker), or OWNED_ENDPOINT (e.g. MinIO).
// Run it on your laptop to compare "S3 over the internet" with "storage next to the app";
// run it on a VM to measure from inside a data center (see DHARM-GUIDE.md, optional part).
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { platform, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { costComparison, PRICES } from './cost.mjs';
import { LAB_DIR, LabError, estimateRequests } from './env.mjs';
import { awsClient, explainS3Error, preflight } from './preflight.mjs';

export const RESULTS_FILE = resolve(LAB_DIR, '../../results/lab-aws.json');
// A test run against a fake local "cloud" must never overwrite the real results file.
export const TEST_RESULTS_FILE = join(tmpdir(), 'lab-aws.DRYRUN.json');

const freePort = () =>
  new Promise((ok, fail) => {
    const s = createServer();
    s.unref();
    s.on('error', fail);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

/** Start server.js with the given S3_* settings and wait until /up answers. */
async function startApp(storeEnv, port) {
  const child = spawn(process.execPath, [resolve(LAB_DIR, 'server.js')], {
    env: { ...process.env, ...storeEnv, PORT: String(port) },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  let exited = false;
  child.on('exit', () => { exited = true; });
  for (let i = 0; i < 100; i++) {
    if (exited) throw new LabError('The attachments service (server.js) stopped while starting. See the error above.');
    try {
      if ((await fetch(`http://127.0.0.1:${port}/up`)).ok) return child;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new LabError('The attachments service did not start within 10 seconds.');
}

const ms = (r) => `p50 ${r.p50ms} ms, p95 ${r.p95ms} ms, ${r.reqPerSec} req/s${r.errors ? `, ${r.errors} ERRORS` : ''}`;

export async function runAws(cfg, { outFile } = {}) {
  const { aws } = cfg;
  const file = outFile ?? (aws.testEndpoint ? TEST_RESULTS_FILE : RESULTS_FILE);
  const est = estimateRequests(cfg);
  const worst =
    (est.puts / 1000) * PRICES.putCopyPostListPer1000 + (est.gets / 1000) * PRICES.getPer1000 + (est.totalBytes * 2 / 1e9) * PRICES.egressPerGB[1].price;
  console.log(
    `Plan: ${cfg.objects} files (${(est.seedBytes / 1e6).toFixed(0)} MB) + ${cfg.benchN} benchmark files of ${cfg.benchSizeKB} KB, ` +
      `about ${est.puts} upload/list and ${est.gets} download requests to S3.\n` +
      `Expected AWS cost: under $${Math.max(0.01, worst).toFixed(2)} even with no free tier (usually $0.00 with it). Run cleanup afterwards.\n`,
  );

  // 0. Preflight: keys, region, bucket and permissions.
  const existing = await preflight(cfg);
  if (existing.count > 0) {
    throw new LabError(
      `There are already ${existing.more ? '1000+' : existing.count} objects under s3://${aws.bucket}/${aws.prefix} from an earlier run.\n` +
        'Mixing runs would make the numbers wrong. Delete them first with the cleanup command\n' +
        '(./lab.sh cleanup  or  lab-WINDOWS.bat cleanup), then run the lab again.',
    );
  }

  // The service, migrate.mjs and bench.mjs all read environment variables (see s3.js), as in the README.
  const cloudEnv = {
    S3_BUCKET: aws.bucket, S3_REGION: aws.region, S3_ACCESS_KEY_ID: aws.accessKeyId, S3_SECRET_ACCESS_KEY: aws.secretAccessKey,
    ...(aws.sessionToken ? { S3_SESSION_TOKEN: aws.sessionToken } : {}),
    ...(aws.testEndpoint ? { S3_ENDPOINT: aws.testEndpoint } : {}),
  };
  if (!aws.testEndpoint) delete process.env.S3_ENDPOINT; // unset endpoint = real AWS S3

  // Owned storage.
  let store = null;
  let storeDir = null;
  let ownedEnv;
  let ownedLabel;
  if (cfg.owned) {
    const o = cfg.owned;
    ownedEnv = { S3_ENDPOINT: o.endpoint, S3_BUCKET: o.bucket, S3_REGION: 'us-east-1', S3_ACCESS_KEY_ID: o.accessKeyId, S3_SECRET_ACCESS_KEY: o.secretAccessKey };
    ownedLabel = o.label ? `${o.label} (${o.endpoint})` : `S3-compatible store at ${o.endpoint} (OWNED_ENDPOINT)`;
  } else {
    const { default: S3rver } = await import('s3rver');
    storeDir = mkdtempSync(join(tmpdir(), 'owned-store-'));
    store = new S3rver({ port: 0, address: '127.0.0.1', silent: true, directory: storeDir, configureBuckets: [{ name: 'owned-attachments' }] });
    const { port } = await store.run();
    ownedEnv = { S3_ENDPOINT: `http://127.0.0.1:${port}`, S3_BUCKET: 'owned-attachments', S3_REGION: 'us-east-1', S3_ACCESS_KEY_ID: 'S3RVER', S3_SECRET_ACCESS_KEY: 'S3RVER' };
    ownedLabel = 'built-in local S3-compatible store on the same machine (s3rver)';
  }

  let app;
  try {
    // 1. Seed "the cloud".
    console.log(`\n[1/4] Uploading ${cfg.objects} files to s3://${aws.bucket}/${aws.prefix}projects/ ...`);
    const s3 = awsClient(cfg);
    const sizesKB = [4, 32, 128, 512, 1024];
    let seededBytes = 0;
    const idx = Array.from({ length: cfg.objects }, (_, i) => i);
    let done = 0;
    await pool(idx, cfg.concurrency, async (i) => {
      const size = sizesKB[i % 5] * 1024;
      try {
        await s3.send(new PutObjectCommand({ Bucket: aws.bucket, Key: `${aws.prefix}projects/${i % 20}/file-${i}.bin`, Body: randomBytes(size) }));
      } catch (err) {
        throw new LabError(explainS3Error(err, cfg, 'Uploading seed files'));
      }
      seededBytes += size;
      if (++done % 25 === 0 || done === cfg.objects) process.stdout.write(`      ${done}/${cfg.objects}\r`);
    });
    console.log(`      seeded ${cfg.objects} objects, ${(seededBytes / 1e6).toFixed(1)} MB`);

    const { bench } = await import('./bench.mjs');
    Object.assign(process.env, { N: String(cfg.benchN), SIZE_KB: String(cfg.benchSizeKB), CONCURRENCY: String(cfg.concurrency), BENCH_PREFIX: aws.prefix });

    // 2. Phase 1: the service runs on the cloud.
    console.log(`[2/4] Benchmarking the service on AWS S3 (${cfg.benchN} uploads + ${cfg.benchN} downloads of ${cfg.benchSizeKB} KB) ...`);
    let port = await freePort();
    app = await startApp(cloudEnv, port);
    process.env.TARGET = `http://127.0.0.1:${port}`;
    const before = await bench();
    app.kill();
    app = null;
    for (const r of before.results) console.log(`      ${r.kind}: ${ms(r)}`);

    // 3. Migrate: inventory -> copy -> verify. Only the lab's prefix is moved.
    console.log(`[3/4] Migrating everything under ${aws.prefix} from S3 to owned storage, then re-reading to verify ...`);
    Object.assign(process.env, {
      SRC_BUCKET: aws.bucket, SRC_REGION: aws.region, SRC_ACCESS_KEY_ID: aws.accessKeyId, SRC_SECRET_ACCESS_KEY: aws.secretAccessKey, SRC_PREFIX: aws.prefix,
      ...(aws.sessionToken ? { SRC_SESSION_TOKEN: aws.sessionToken } : {}),
      DST_ENDPOINT: ownedEnv.S3_ENDPOINT, DST_BUCKET: ownedEnv.S3_BUCKET, DST_REGION: 'us-east-1',
      DST_ACCESS_KEY_ID: ownedEnv.S3_ACCESS_KEY_ID, DST_SECRET_ACCESS_KEY: ownedEnv.S3_SECRET_ACCESS_KEY,
      CONCURRENCY: String(Math.max(cfg.concurrency, 16)),
    });
    if (aws.testEndpoint) process.env.SRC_ENDPOINT = aws.testEndpoint;
    else delete process.env.SRC_ENDPOINT;
    const { migrate } = await import('./migrate.mjs');
    let migration;
    try {
      migration = await migrate();
    } catch (err) {
      throw new LabError(explainS3Error(err, cfg, 'Migration'));
    }
    process.env.CONCURRENCY = String(cfg.concurrency);
    console.log(`      ${migration.objects} objects, ${(migration.bytes / 1e6).toFixed(1)} MB, ${migration.throughputMBps} MB/s, mismatches: ${migration.mismatches}`);

    // 4. Phase 2: same service, pointed at owned storage. Only environment variables change.
    console.log('[4/4] Switching the service to owned storage (config change only) and benchmarking again ...');
    port = await freePort();
    app = await startApp(ownedEnv, port);
    process.env.TARGET = `http://127.0.0.1:${port}`;
    const sanity = await fetch(`http://127.0.0.1:${port}/files/${aws.prefix}projects/0/file-0.bin`);
    await sanity.arrayBuffer();
    const after = await bench();
    app.kill();
    app = null;
    for (const r of after.results) console.log(`      ${r.kind}: ${ms(r)}`);

    const cost = costComparison(cfg, seededBytes, migration);
    const report = {
      note:
        `${aws.testEndpoint ? 'TEST run against a local fake S3, not AWS' : 'Real AWS run'}, ${new Date().toISOString().slice(0, 10)}. Cloud phase: the service ran on ${cfg.runLocation ? `${cfg.runLocation} (${platform()})` : `a ${platform()} machine`} against S3 bucket ` +
        `"${aws.bucket}" in ${aws.region} (keys under ${aws.prefix}). Owned phase: the same service against a ${ownedLabel}. ` +
        'Latency differences therefore include the network path between this machine and S3.',
      seeded: { objects: cfg.objects, bytes: seededBytes },
      migration,
      migratedFileServedAfterSwitch: sanity.ok,
      benchBeforeOnCloud: before,
      benchAfterOnOwned: after,
      cost,
    };
    mkdirSync(resolve(file, '..'), { recursive: true });
    writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
    report.file = file; // for the caller only, not written to the JSON
    return report;
  } finally {
    if (app) app.kill();
    if (store) await store.close().catch(() => {});
    if (storeDir) rmSync(storeDir, { recursive: true, force: true });
  }
}
