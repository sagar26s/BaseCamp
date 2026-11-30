// --minio: run real MinIO in Docker on this machine as the "owned storage" target
// (the stand-in for 37signals' Pure Storage arrays). Uses plain `docker run`, so it works with
// Docker Desktop (Windows/Mac) and with a bare Docker Engine on a Linux VM (no compose plugin needed).
// No dependencies outside Node itself.
import { spawnSync } from 'node:child_process';
import { LabError } from './env.mjs';

export const CONTAINER = 'mini-repatriation-minio';
export const VOLUME = 'mini-repatriation-minio-data';
const IMAGE = process.env.MINIO_IMAGE || 'minio/minio:latest';
const PORT = Number(process.env.MINIO_PORT || 9000);
const ENDPOINT = `http://127.0.0.1:${PORT}`;
const USER = 'minioadmin';
const PASS = 'minioadmin'; // local lab only: the port is bound to 127.0.0.1, not the internet

const docker = (args, opts = {}) => spawnSync('docker', args, { encoding: 'utf8', ...opts });

/** Throws a LabError with a fix if Docker is missing, not running, or not usable by this user. */
export function checkDocker() {
  const v = docker(['--version']);
  if (v.error?.code === 'ENOENT' || v.status !== 0)
    throw new LabError(
      'Docker is not installed, and --minio needs it.\n' +
        '  - Windows/Mac: install Docker Desktop from https://www.docker.com/products/docker-desktop and start it.\n' +
        '  - Ubuntu VM:   sudo apt install -y docker.io && sudo usermod -aG docker $USER   (then log out and in)\n' +
        'Or run without --minio: the lab then uses its built-in local store (no Docker needed).',
    );
  const info = docker(['info', '--format', '{{.ServerVersion}}']);
  if (info.status !== 0) {
    const err = `${info.stderr || ''}`;
    if (/permission denied/i.test(err))
      throw new LabError(
        'Docker is installed but this user may not use it (permission denied on the Docker socket).\n' +
          'Fix: sudo usermod -aG docker $USER, then log out and back in (or reboot), and run again.',
      );
    throw new LabError(
      'Docker is installed but not running.\n' +
        '  - Windows/Mac: open Docker Desktop and wait until it says "Engine running", then run again.\n' +
        '  - Linux:       sudo systemctl start docker\n' +
        'Or run without --minio to use the built-in local store.',
    );
  }
}

async function healthy() {
  try {
    return (await fetch(`${ENDPOINT}/minio/health/live`, { signal: AbortSignal.timeout(1500) })).ok;
  } catch {
    return false;
  }
}

/** Start (or reuse) MinIO and return the `owned` config block used by aws-run.mjs. */
export async function startMinio() {
  const owned = { endpoint: ENDPOINT, bucket: 'owned-attachments', accessKeyId: USER, secretAccessKey: PASS, label: 'MinIO in Docker on this machine' };
  if (await healthy()) {
    console.log(`MinIO is already running on ${ENDPOINT}; using it (user/password must be ${USER}/${PASS}).`);
    return owned;
  }
  checkDocker();
  const state = docker(['inspect', '-f', '{{.State.Running}}', CONTAINER]);
  if (state.status === 0) {
    console.log(`Starting the existing ${CONTAINER} container ...`);
    const r = docker(['start', CONTAINER], { stdio: 'inherit' });
    if (r.status !== 0) throw new LabError(`Could not start the ${CONTAINER} container. Try: docker rm -f ${CONTAINER}  and run again.`);
  } else {
    console.log(`Starting MinIO in Docker (${IMAGE}); the first time this downloads the image ...`);
    const r = docker(
      ['run', '-d', '--name', CONTAINER, '-p', `127.0.0.1:${PORT}:9000`, '-p', '127.0.0.1:9001:9001',
        '-e', `MINIO_ROOT_USER=${USER}`, '-e', `MINIO_ROOT_PASSWORD=${PASS}`, '-v', `${VOLUME}:/data`,
        IMAGE, 'server', '/data', '--console-address', ':9001'],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    if (r.status !== 0) {
      const err = r.stderr || '';
      if (/port is already allocated|address already in use/i.test(err))
        throw new LabError(`Port ${PORT} is already in use (maybe "docker compose up" from this folder). Stop it with: docker compose down   or set MINIO_PORT=9100 and run again.`);
      throw new LabError(`docker run failed:\n${err.trim()}\nCheck your internet connection (the image comes from Docker Hub).`);
    }
  }
  for (let i = 0; i < 60; i++) {
    if (await healthy()) {
      console.log(`MinIO is up on ${ENDPOINT} (web console http://127.0.0.1:9001, ${USER}/${PASS}).\n`);
      return owned;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new LabError(`MinIO did not become healthy within 60 s. See: docker logs ${CONTAINER}`);
}

/** Remove the MinIO container and its data volume (local only; nothing in AWS). */
export function removeMinio() {
  const v = docker(['--version']);
  if (v.status !== 0) return false;
  const had = docker(['inspect', CONTAINER]).status === 0;
  docker(['rm', '-f', CONTAINER]);
  docker(['volume', 'rm', VOLUME]);
  if (had) console.log(`Removed the local ${CONTAINER} container and its data volume.`);
  return had;
}
