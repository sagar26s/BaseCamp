// Reads lab/mini-repatriation/.env and checks it, so every mode (aws, preflight, cleanup)
// gets the same settings and the same plain-English error messages on every OS.
// No dependencies: this file must work before `npm install` has run.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LAB_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// LAB_ENV_FILE lets you keep several settings files (or test the runner) without touching .env.
export const ENV_FILE = process.env.LAB_ENV_FILE ? resolve(process.env.LAB_ENV_FILE) : resolve(LAB_DIR, '.env');
export const ENV_EXAMPLE = resolve(LAB_DIR, '.env.example');

// Values copied unchanged from .env.example count as "not filled in".
const PLACEHOLDERS = new Set(['', 'paste-your-access-key-id-here', 'paste-your-secret-access-key-here', 'your-bucket-name-here', 'changeme']);

export class LabError extends Error {}

/** Parse a .env file: KEY=VALUE lines, # comments, optional quotes. Copes with Windows line endings and a BOM. */
export function parseEnvFile(path) {
  const out = {};
  const text = readFileSync(path, 'utf8').replace(/^﻿/, '');
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, ''); // trailing comment
    }
    out[m[1]] = value;
  }
  return out;
}

export const mask = (s) => (s && s.length > 8 ? `${s.slice(0, 4)}...${s.slice(-4)}` : '****');

const num = (v, name, def, min, max, problems) => {
  if (v === undefined || v === '') return def;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) problems.push(`${name} must be a number from ${min} to ${max} (it is "${v}").`);
  return n;
};

const int = (v, name, def, min, max, problems) => {
  if (v === undefined || v === '') return def;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) problems.push(`${name} must be a whole number from ${min} to ${max} (it is "${v}").`);
  return n;
};

/**
 * Load .env and return the lab's configuration, or throw a LabError that lists every problem.
 * Values in .env win over variables already set in the shell, so what you see in the file is what runs.
 */
export function loadConfig() {
  if (!existsSync(ENV_FILE)) {
    throw new LabError(`No .env file found at ${ENV_FILE}`);
  }
  const fileVars = parseEnvFile(ENV_FILE);
  const get = (k) => {
    const v = (fileVars[k] ?? process.env[k] ?? '').trim();
    return PLACEHOLDERS.has(v) ? '' : v;
  };
  const problems = [];
  const warnings = [];

  const accessKeyId = get('AWS_ACCESS_KEY_ID');
  const secretAccessKey = get('AWS_SECRET_ACCESS_KEY');
  const sessionToken = get('AWS_SESSION_TOKEN');
  const region = get('AWS_REGION');
  let bucket = get('LAB_BUCKET');
  let prefix = get('LAB_PREFIX') || 'mini-repatriation-lab/';

  if (!accessKeyId) problems.push('AWS_ACCESS_KEY_ID is not filled in (the "Access key" shown when you created the key, starts with AKIA).');
  else if (!/^(AKIA|ASIA)[A-Z0-9]{16}$/.test(accessKeyId))
    problems.push(`AWS_ACCESS_KEY_ID "${mask(accessKeyId)}" does not look like an access key ID (20 capital letters/digits starting with AKIA). Did you paste the secret into the wrong line?`);
  if (!secretAccessKey) problems.push('AWS_SECRET_ACCESS_KEY is not filled in (the "Secret access key", 40 characters, shown only once when you created the key).');
  else if (/\s/.test(secretAccessKey)) problems.push('AWS_SECRET_ACCESS_KEY contains a space. Paste it again without spaces.');
  else if (secretAccessKey.length !== 40) warnings.push(`AWS_SECRET_ACCESS_KEY is ${secretAccessKey.length} characters; AWS secrets are normally 40. Check you copied all of it.`);
  if (accessKeyId.startsWith('ASIA') && !sessionToken)
    problems.push('Your access key starts with ASIA (temporary credentials), so AWS_SESSION_TOKEN must be filled in too.');

  if (!region) problems.push('AWS_REGION is not filled in (the region your bucket is in, e.g. us-east-1).');
  else if (!/^[a-z]{2}(-gov)?-[a-z]+-\d$/.test(region)) problems.push(`AWS_REGION "${region}" is not a region code. Use the code, e.g. us-east-1, not the name "N. Virginia".`);

  bucket = bucket.replace(/^s3:\/\//, '').replace(/^arn:aws:s3:::/, '').replace(/\/.*$/, '');
  if (!bucket) problems.push('LAB_BUCKET is not filled in (the name of the S3 bucket you created).');
  else if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket))
    problems.push(`LAB_BUCKET "${bucket}" is not a valid bucket name (3-63 characters: lowercase letters, digits, dots, hyphens).`);

  prefix = prefix.replace(/^\/+/, '');
  if (!prefix.endsWith('/')) prefix += '/';
  if (prefix === '/' || /[*?]/.test(prefix)) problems.push('LAB_PREFIX must be a folder name such as mini-repatriation-lab/ (not empty, no * or ?).');

  const objects = int(get('LAB_OBJECTS'), 'LAB_OBJECTS', 300, 10, 1000, problems);
  const benchN = int(get('BENCH_N'), 'BENCH_N', 200, 10, 500, problems);
  const benchSizeKB = int(get('BENCH_SIZE_KB'), 'BENCH_SIZE_KB', 64, 1, 1024, problems);
  const concurrency = int(get('CONCURRENCY'), 'CONCURRENCY', 8, 1, 32, problems);

  const ownedMonthlyUSD = num(get('OWNED_MONTHLY_USD'), 'OWNED_MONTHLY_USD', 0, 0, 10000, problems);
  const projectionTB = num(get('PROJECTION_TB'), 'PROJECTION_TB', 10, 0.001, 100000, problems);

  const ownedEndpoint = get('OWNED_ENDPOINT');
  if (ownedEndpoint && !/^https?:\/\//.test(ownedEndpoint)) problems.push(`OWNED_ENDPOINT "${ownedEndpoint}" must start with http:// or https://`);

  if (problems.length) {
    throw new LabError(`Please fix these in ${ENV_FILE}:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }

  return {
    aws: {
      accessKeyId, secretAccessKey, sessionToken, region, bucket, prefix,
      // For testing the runner without AWS only: point "the cloud" at a local S3-compatible server.
      testEndpoint: process.env.LAB_TEST_S3_ENDPOINT || undefined,
    },
    objects,
    benchN,
    benchSizeKB,
    concurrency,
    ownedMonthlyUSD,
    ownedCostLabel: get('OWNED_COST_LABEL'),
    runLocation: get('RUN_LOCATION'),
    projectionTB,
    owned: ownedEndpoint
      ? {
          endpoint: ownedEndpoint,
          bucket: get('OWNED_BUCKET') || 'owned-attachments',
          accessKeyId: get('OWNED_ACCESS_KEY_ID') || 'minioadmin',
          secretAccessKey: get('OWNED_SECRET_ACCESS_KEY') || 'minioadmin',
        }
      : null,
    warnings,
  };
}

/**
 * Configuration for --dry-run: the whole AWS sequence against a local fake S3 at `endpoint`.
 * Never reads .env, so real keys are never used or printed. Sizes can be set in the shell.
 */
export function dryRunConfig(endpoint, bucket) {
  const problems = [];
  const e = (k) => process.env[k];
  const cfg = {
    aws: { accessKeyId: 'S3RVER', secretAccessKey: 'S3RVER', sessionToken: '', region: 'us-east-1', bucket, prefix: 'mini-repatriation-lab/', testEndpoint: endpoint },
    objects: int(e('LAB_OBJECTS'), 'LAB_OBJECTS', 300, 10, 1000, problems),
    benchN: int(e('BENCH_N'), 'BENCH_N', 200, 10, 500, problems),
    benchSizeKB: int(e('BENCH_SIZE_KB'), 'BENCH_SIZE_KB', 64, 1, 1024, problems),
    concurrency: int(e('CONCURRENCY'), 'CONCURRENCY', 8, 1, 32, problems),
    ownedMonthlyUSD: num(e('OWNED_MONTHLY_USD'), 'OWNED_MONTHLY_USD', 0, 0, 10000, problems),
    ownedCostLabel: e('OWNED_COST_LABEL') || '',
    runLocation: e('RUN_LOCATION') || 'dry run on this computer',
    projectionTB: num(e('PROJECTION_TB'), 'PROJECTION_TB', 10, 0.001, 100000, problems),
    owned: null,
    warnings: [],
  };
  if (problems.length) throw new LabError(`Please fix these shell variables:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  return cfg;
}

/** Rough request counts for one `aws` run, used to show that it stays inside the free tier. */
export function estimateRequests(cfg) {
  const puts = cfg.objects + cfg.benchN + 4; // seed + bench uploads + list/preflight
  const gets = cfg.objects + cfg.benchN * 2 + 2; // migration reads + bench downloads (bench objects are migrated too)
  const sizesKB = [4, 32, 128, 512, 1024];
  let seedBytes = 0;
  for (let i = 0; i < cfg.objects; i++) seedBytes += sizesKB[i % 5] * 1024;
  const totalBytes = seedBytes + cfg.benchN * cfg.benchSizeKB * 1024;
  return { puts, gets, seedBytes, totalBytes };
}
