// Runs the whole lab on one laptop with no accounts and no Docker:
//   two local S3-compatible servers stand in for "the cloud" and "our own storage",
//   the attachments service runs against the cloud, the files are migrated and verified,
//   then the service is switched to our storage and benchmarked again.
// This proves the procedure. Real cloud-vs-owned latency needs the AWS + VM setup in README.md.
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import S3rver from 's3rver';
import { s3FromEnv } from '../s3.js';

const here = dirname(fileURLToPath(import.meta.url));
const OBJECTS = Number(process.env.OBJECTS ?? 300);

async function startStore(port, bucket) {
  const server = new S3rver({
    port,
    address: '127.0.0.1',
    silent: true,
    directory: mkdtempSync(join(tmpdir(), `store-${port}-`)),
    configureBuckets: [{ name: bucket }],
  });
  await server.run();
  return server;
}

function startApp(endpoint, bucket, port) {
  const child = spawn(process.execPath, [resolve(here, '../server.js')], {
    env: { ...process.env, PORT: String(port), S3_ENDPOINT: endpoint, S3_BUCKET: bucket, S3_ACCESS_KEY_ID: 'S3RVER', S3_SECRET_ACCESS_KEY: 'S3RVER' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((ok) => child.stdout.once('data', () => ok(child)));
}

const cloud = await startStore(4568, 'cloud-attachments');
const owned = await startStore(4569, 'owned-attachments');
process.env.S3_ACCESS_KEY_ID = 'S3RVER';
process.env.S3_SECRET_ACCESS_KEY = 'S3RVER';

// Seed "the cloud" with attachments of mixed sizes (4 KB to 1 MB), like real uploads.
process.env.SEED_ENDPOINT = 'http://127.0.0.1:4568';
process.env.SEED_BUCKET = 'cloud-attachments';
process.env.SEED_ACCESS_KEY_ID = 'S3RVER';
process.env.SEED_SECRET_ACCESS_KEY = 'S3RVER';
const seed = s3FromEnv('SEED');
let seededBytes = 0;
for (let i = 0; i < OBJECTS; i++) {
  const size = [4, 32, 128, 512, 1024][i % 5] * 1024;
  seededBytes += size;
  await seed.client.send(new PutObjectCommand({ Bucket: seed.bucket, Key: `projects/${i % 20}/file-${i}.bin`, Body: randomBytes(size) }));
}
console.log(`seeded ${OBJECTS} objects, ${(seededBytes / 1e6).toFixed(1)} MB`);

const { bench } = await import('./bench.mjs');

// Phase 1: service runs on "the cloud"
let app = await startApp('http://127.0.0.1:4568', 'cloud-attachments', 3001);
process.env.TARGET = 'http://127.0.0.1:3001';
const before = await bench();
app.kill();

// Phase 2: migrate with inventory -> copy -> verify
Object.assign(process.env, {
  SRC_ENDPOINT: 'http://127.0.0.1:4568', SRC_BUCKET: 'cloud-attachments', SRC_ACCESS_KEY_ID: 'S3RVER', SRC_SECRET_ACCESS_KEY: 'S3RVER',
  DST_ENDPOINT: 'http://127.0.0.1:4569', DST_BUCKET: 'owned-attachments', DST_ACCESS_KEY_ID: 'S3RVER', DST_SECRET_ACCESS_KEY: 'S3RVER',
});
const { migrate } = await import('./migrate.mjs');
const migration = await migrate();

// Phase 3: same service, pointed at our own storage — only environment variables change
app = await startApp('http://127.0.0.1:4569', 'owned-attachments', 3002);
process.env.TARGET = 'http://127.0.0.1:3002';
const sanity = await fetch('http://127.0.0.1:3002/files/projects/0/file-0.bin');
const after = await bench();
app.kill();

const report = {
  note: 'Both stores are local, so this run validates the procedure, not cloud-vs-owned latency.',
  seeded: { objects: OBJECTS, bytes: seededBytes },
  migration,
  migratedFileServedAfterSwitch: sanity.ok,
  benchBeforeOnCloud: before,
  benchAfterOnOwned: after,
};
const outDir = resolve(here, '../../../results');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'lab-local.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await cloud.close();
await owned.close();
process.exit(migration.mismatches || !sanity.ok ? 1 : 0);
