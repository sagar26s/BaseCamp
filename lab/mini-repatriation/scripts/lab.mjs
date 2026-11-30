// One entry point for the whole lab, used by lab.sh (Mac/Linux) and lab-WINDOWS.bat (Windows).
//   node scripts/lab.mjs [aws|dry-run|local|preflight|cleanup|help] [--cleanup] [--delete-bucket] [--minio]
// Keep this file free of static imports from node_modules: it runs `npm install` itself first.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

const isWin = process.platform === 'win32';
const cmd = isWin ? 'lab-WINDOWS.bat' : './lab.sh';

const major = Number(process.versions.node.split('.')[0]);
if (major < 20) {
  // @aws-sdk/client-s3 (3.11xx, pinned in package-lock.json) requires Node.js 20+.
  console.error(`Node.js ${process.versions.node} is too old. Install Node.js 20 or newer (the LTS version from https://nodejs.org), then run ${cmd} again.`);
  process.exit(1);
}

const { LAB_DIR, ENV_FILE, ENV_EXAMPLE, LabError, loadConfig, dryRunConfig, mask } = await import('./env.mjs');
const REPO = resolve(LAB_DIR, '../..');
// Short paths for messages: relative when inside the repository, absolute otherwise (e.g. the temp folder).
const rel = (p) => (relative(REPO, p).startsWith('..') ? p : relative(process.cwd(), p) || p);

// ---- arguments -------------------------------------------------------------------------------
const MODES = ['aws', 'dry-run', 'local', 'preflight', 'cleanup', 'help'];
const FLAGS = ['cleanup', 'delete-bucket', 'minio'];
let mode = null;
const flags = new Set();
for (const raw of process.argv.slice(2)) {
  const a = raw.toLowerCase().replace(/^--?/, '').replace(/^dryrun$/, 'dry-run').replace(/^h$/, 'help');
  if (raw.startsWith('-') && FLAGS.includes(a)) flags.add(a); // --cleanup is a flag; plain "cleanup" is the mode
  else if (MODES.includes(a) && mode === null) mode = a;
  else {
    console.error(`Unknown option "${raw}".\n`);
    mode = 'help';
    process.exitCode = 2;
    break;
  }
}
mode ??= 'aws';

function help() {
  console.log(`Mini-repatriation lab

Usage: ${cmd} [mode] [options]

Modes
  aws          (default) the real experiment: AWS S3 bucket -> owned storage, writes results/lab-aws.json
  --dry-run    the same AWS sequence against a fake local S3 (no account, no .env needed). Writes a
               throw-away file in your temp folder; results/ is not touched
  local        the original local demo (two local stores), rewrites results/lab-local.json
  preflight    only check that the keys, region and bucket in .env work
  cleanup      delete what the lab put in S3 (only objects under LAB_PREFIX)
  help         show this message

Options
  --cleanup        (aws, dry-run) delete the lab's S3 objects right after the run, so nothing is billed
  --delete-bucket  (cleanup, or with --cleanup) also delete the bucket, only if it is then empty
  --minio          use real MinIO in Docker on this machine as owned storage (needs Docker running).
                   Without it the lab uses a built-in local S3-compatible store (no Docker)
                   With "cleanup", also removes the local MinIO container and its data

Examples
  ${cmd} --dry-run              test everything without AWS
  ${cmd} preflight              check .env
  ${cmd} --minio --cleanup      real run with MinIO, then delete the S3 test files
  ${cmd} cleanup --delete-bucket

Step-by-step instructions: DHARM-GUIDE.md`);
}

// ---- prerequisites ---------------------------------------------------------------------------
function npmInstallIfNeeded() {
  const needed = ['@aws-sdk/client-s3', 's3rver'].some((p) => !existsSync(resolve(LAB_DIR, 'node_modules', p, 'package.json')));
  if (!needed) return;
  console.log('Installing dependencies (first run only, takes a minute) ...');
  const r = spawnSync(isWin ? 'npm.cmd' : 'npm', ['install', '--no-audit', '--no-fund'], { cwd: LAB_DIR, stdio: 'inherit', shell: isWin });
  if (r.error?.code === 'ENOENT') {
    console.error('\n"npm" was not found. It comes with Node.js from https://nodejs.org (Ubuntu VM: sudo snap install node --classic --channel=22).');
    process.exit(1);
  }
  if (r.status !== 0) {
    console.error('\n"npm install" failed. Check your internet connection and run the command again.');
    process.exit(1);
  }
}

function requireEnvFile() {
  if (existsSync(ENV_FILE)) return;
  copyFileSync(ENV_EXAMPLE, ENV_FILE);
  console.error(
    `Created ${rel(ENV_FILE)} from .env.example.\n` +
      `Open it in a text editor, fill in your AWS keys, region and bucket name (see DHARM-GUIDE.md, step 5),\n` +
      `save it, then run ${cmd} again. (To try the lab without AWS first: ${cmd} --dry-run)`,
  );
  process.exit(2);
}

function configOrExit() {
  requireEnvFile();
  try {
    const cfg = loadConfig();
    for (const w of cfg.warnings) console.warn(`Warning: ${w}`);
    console.log(`Using key ${mask(cfg.aws.accessKeyId)}, bucket ${cfg.aws.bucket}, region ${cfg.aws.region}, prefix ${cfg.aws.prefix}\n`);
    return cfg;
  } catch (err) {
    if (err instanceof LabError) {
      console.error(err.message);
      process.exit(2);
    }
    throw err;
  }
}

async function useMinioIfAsked(cfg) {
  if (!flags.has('minio')) return;
  const { startMinio } = await import('./minio.mjs');
  cfg.owned = await startMinio();
}

// ---- output ----------------------------------------------------------------------------------
function summary(report) {
  const m = report.migration;
  const c = report.cost;
  const row = (label, b) => {
    const [put, get] = b.results;
    return `  ${label.padEnd(22)} PUT p50 ${String(put.p50ms).padStart(7)} ms  p95 ${String(put.p95ms).padStart(7)} ms   GET p50 ${String(get.p50ms).padStart(7)} ms  p95 ${String(get.p95ms).padStart(7)} ms`;
  };
  const ok = m.mismatches === 0 && report.migratedFileServedAfterSwitch;
  console.log(`
==================== Summary ====================
  Migrated:              ${m.objects} objects, ${(m.bytes / 1e6).toFixed(1)} MB in ${m.copySeconds} s (${m.throughputMBps} MB/s), verified in ${m.verifySeconds} s
  Mismatches:            ${m.mismatches}  ${m.safeToDeleteSource ? '(safe to delete the source)' : '(NOT safe to delete the source)'}
  File served after switch: ${report.migratedFileServedAfterSwitch ? 'yes' : 'NO'}
${row('Before (cloud):', report.benchBeforeOnCloud)}
${row('After (owned):', report.benchAfterOnOwned)}
  Cost of this run:      $${c.thisRun.worstCaseTotalUSD} worst case (requests $${c.thisRun.requestsUSD}, transfer out $${c.thisRun.egressUSDIfFreeAllowanceUsedUp} if no free allowance)
  Per month, this data:  S3 $${c.monthlyAtLabScale.s3StorageUSD}  vs  owned $${c.monthlyAtLabScale.ownedUSD} (${c.monthlyAtLabScale.ownedCostBasis})
  At ${c.projection.dataTB} TB:              S3 $${c.projection.s3StoragePerMonthUSD}/month, one-time exit egress $${c.projection.oneTimeExitEgressUSD}, copy ~${c.projection.copyHoursAtMeasuredThroughput} h at this speed
  Results written to:    ${rel(report.file)}
=================================================
${ok ? 'SUCCESS.' : 'FINISHED WITH PROBLEMS: see mismatches / file served above.'}`);
}

/** Same keys, nested the same way, as results/lab-local.json (lab-aws.json may add keys such as "cost"). */
function schemaCheck(report) {
  const localFile = resolve(LAB_DIR, '../../results/lab-local.json');
  if (!existsSync(localFile)) return;
  const missing = [];
  const walk = (ref, got, path) => {
    if (Array.isArray(ref)) return ref.forEach((r, i) => walk(r, got?.[i], `${path}[${i}]`));
    if (ref && typeof ref === 'object') {
      for (const k of Object.keys(ref)) {
        if (!got || !(k in got)) missing.push(`${path}.${k}`);
        else walk(ref[k], got[k], `${path}.${k}`);
      }
    } else if (typeof ref !== typeof got) missing.push(`${path} (type ${typeof got}, expected ${typeof ref})`);
  };
  walk(JSON.parse(readFileSync(localFile, 'utf8')), report, '$');
  if (missing.length) console.log(`Schema check vs results/lab-local.json: MISSING ${missing.join(', ')}`);
  else console.log('Schema check: every field of results/lab-local.json is present with the same type (plus the extra "cost" block).');
  return missing.length === 0;
}

// ---- main ------------------------------------------------------------------------------------
try {
  if (mode === 'help') {
    help();
    process.exit(process.exitCode ?? 0);
  }

  if (mode === 'local') {
    npmInstallIfNeeded();
    console.log('Running the local demo (no AWS, no Docker): two local S3-compatible stores on this computer ...\n');
    const r = spawnSync(process.execPath, [resolve(LAB_DIR, 'scripts/local-demo.mjs')], { cwd: LAB_DIR, stdio: 'inherit' });
    process.exit(r.status ?? 1);
  }

  if (mode === 'dry-run') {
    npmInstallIfNeeded();
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { default: S3rver } = await import('s3rver');
    console.log('DRY RUN: the full AWS sequence against a fake S3 on this computer. .env is not read; nothing is sent to AWS.\n');
    const dir = mkdtempSync(join(tmpdir(), 'fake-aws-s3-'));
    const fake = new S3rver({ port: 0, address: '127.0.0.1', silent: true, directory: dir, configureBuckets: [{ name: 'dry-run-lab-bucket' }] });
    const { port } = await fake.run();
    let exit = 0;
    try {
      const cfg = dryRunConfig(`http://127.0.0.1:${port}`, 'dry-run-lab-bucket');
      await useMinioIfAsked(cfg);
      const { runAws } = await import('./aws-run.mjs');
      const report = await runAws(cfg);
      summary(report);
      if (schemaCheck(report) === false) exit = 1;
      if (report.migration.mismatches || !report.migratedFileServedAfterSwitch) exit = 1;
      console.log('\nTesting cleanup on the fake bucket (always done in a dry run) ...');
      const r = await (await import('./cleanup.mjs')).cleanup(cfg, { deleteBucket: flags.has('delete-bucket') });
      if (r.failed || r.left) exit = 1;
      console.log(`\nDry run ${exit ? 'FAILED' : 'passed'}. Next: fill in .env and run "${cmd} preflight", then "${cmd}".`);
    } finally {
      await fake.close().catch(() => {});
      rmSync(dir, { recursive: true, force: true });
    }
    process.exit(exit);
  }

  const cfg = configOrExit();
  npmInstallIfNeeded();

  if (mode === 'preflight') {
    await useMinioIfAsked(cfg);
    await (await import('./preflight.mjs')).preflight(cfg);
    console.log('\nPreflight passed: your keys, region, bucket and permissions are fine.');
  } else if (mode === 'cleanup') {
    const r = await (await import('./cleanup.mjs')).cleanup(cfg, { deleteBucket: flags.has('delete-bucket') });
    if (flags.has('minio')) (await import('./minio.mjs')).removeMinio();
    process.exit(r.failed ? 1 : 0);
  } else {
    await useMinioIfAsked(cfg);
    const { runAws, RESULTS_FILE } = await import('./aws-run.mjs');
    let report;
    try {
      report = await runAws(cfg);
    } catch (err) {
      if (flags.has('cleanup') && err instanceof LabError) {
        console.error(`\n${err.message}\n\nCleaning up what was uploaded so far (--cleanup) ...`);
        await (await import('./cleanup.mjs')).cleanup(cfg, { deleteBucket: flags.has('delete-bucket') }).catch((e) => console.error(e.message));
        process.exit(1);
      }
      throw err;
    }
    summary(report);
    schemaCheck(report);
    const commit = report.file === RESULTS_FILE ? `commit ${rel(report.file)} (DHARM-GUIDE.md step 9)` : 'nothing to commit (test run)';
    if (flags.has('cleanup')) {
      console.log('');
      await (await import('./cleanup.mjs')).cleanup(cfg, { deleteBucket: flags.has('delete-bucket') });
      console.log(`\nNext: ${commit}, then delete your access key (step 10).`);
    } else {
      console.log(`\nNext: ${commit}, then run "${cmd} cleanup" so nothing is left in S3.`);
    }
    process.exit(report.migration.mismatches || !report.migratedFileServedAfterSwitch ? 1 : 0);
  }
} catch (err) {
  if (err instanceof LabError) {
    console.error(`\n${err.message}`);
    if (mode === 'aws') console.error(`\nIf some files were already uploaded, run "${cmd} cleanup" before trying again.`);
    process.exit(1);
  }
  throw err;
}
