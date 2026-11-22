// Latency benchmark for the attachments service: N uploads then N downloads, reports p50/p95/p99.
//   TARGET=http://localhost:3000 N=200 SIZE_KB=64 node scripts/bench.mjs
import { randomBytes } from 'node:crypto';

// Settings are read when bench() runs, so one process can benchmark several targets.
const cfg = () => ({
  target: process.env.TARGET ?? 'http://localhost:3000',
  n: Number(process.env.N ?? 200),
  sizeKB: Number(process.env.SIZE_KB ?? 64),
  concurrency: Number(process.env.CONCURRENCY ?? 8),
});

const pct = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b);
  return +s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))].toFixed(2);
};

async function run(kind, fn, { n, concurrency }) {
  const times = [];
  let i = 0;
  let errors = 0;
  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (i < n) {
        const k = i++;
        const s = performance.now();
        try {
          const r = await fn(k);
          if (!r.ok) errors++;
          await r.arrayBuffer();
        } catch {
          errors++;
        }
        times.push(performance.now() - s);
      }
    }),
  );
  const secs = (performance.now() - t0) / 1000;
  return { kind, requests: n, errors, p50ms: pct(times, 50), p95ms: pct(times, 95), p99ms: pct(times, 99), reqPerSec: +(n / secs).toFixed(1) };
}

export async function bench() {
  const c = cfg();
  const { target, sizeKB, concurrency } = c;
  const body = randomBytes(sizeKB * 1024);
  const tag = Date.now().toString(36);
  const put = await run('PUT', (k) => fetch(`${target}/files/bench-${tag}-${k}`, { method: 'PUT', body }), c);
  const get = await run('GET', (k) => fetch(`${target}/files/bench-${tag}-${k}`), c);
  return { target, sizeKB, concurrency, results: [put, get] };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(await bench(), null, 2));
}
