# Mini-repatriation lab

The 37signals playbook at student scale. A small "attachments" service (standing in for Basecamp's file uploads) starts on cloud object storage. We move its files to an S3-compatible store we run ourselves, prove nothing was lost, and switch the service over by changing configuration only.

| 37signals did | This lab does |
|---|---|
| Moved ~6 PB of files from AWS S3 to Pure Storage FlashBlade arrays | Moves a bucket from S3 (or a local stand-in) to MinIO |
| Replaced Kubernetes (EKS) with Kamal for deploys | Deploys with Kamal (`config/deploy.yml`) |
| Used Pure's S3-compatible API, so the app code barely changed | The app reads one set of environment variables (`s3.js`), so switching is a config change |
| Inventory, copy, verify, then delete | `scripts/migrate.mjs` does inventory, copy with MD5, and a full re-read verification |

## 1. Run it locally (no accounts, no Docker)

```bash
cd lab/mini-repatriation
npm install
npm run demo
```

The demo starts two local S3-compatible servers ("the cloud" and "our storage"), seeds 300 files (about 104 MB), benchmarks the service, migrates and verifies the files, switches the service over, and benchmarks it again. Results go to `results/lab-local.json`.

Both stores are on one laptop, so this run checks the procedure (zero mismatches, files still served after the switch). It does not measure cloud-vs-owned latency.

## 2. Run "our own data center" with Docker

```bash
docker compose up -d            # MinIO on :9000 (console :9001), app on :3000
curl -X PUT --data-binary @README.md http://localhost:3000/files/readme.md
curl http://localhost:3000/files/readme.md
```

## 3. The real experiment: AWS S3 to storage you control

**Step-by-step guide (AWS account, least-privilege IAM policy, `.env`, running, cleanup, troubleshooting): [DHARM-GUIDE.md](DHARM-GUIDE.md).**

One command runs the whole sequence: preflight, seed S3, benchmark on S3, migrate and verify, switch, benchmark on owned storage, and cost comparison. It writes `results/lab-aws.json` (the same fields as `lab-local.json`, plus a `cost` block):

```bash
./lab.sh --dry-run          # same sequence against a fake local S3: no AWS account, no .env
./lab.sh preflight          # check the keys, region, bucket and permissions in .env
./lab.sh --cleanup          # real run, then delete the S3 test files (add --minio for MinIO in Docker)
./lab.sh cleanup --delete-bucket
```

On Windows, use `lab-WINDOWS.bat` with the same arguments. Settings are in `.env`; see `.env.example`. The runner drives `server.js`, `scripts/bench.mjs` and `scripts/migrate.mjs` (all configured by environment variables, see `s3.js`), so the manual steps below still work.

Manual version, with owned storage deployed to a VM with Kamal:

1. **Cloud phase.** Run the service against your bucket: `S3_BUCKET=<bucket> S3_REGION=us-east-1 S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=... npm start`, then `TARGET=http://localhost:3000 N=200 SIZE_KB=64 npm run bench`.
2. **Owned storage on the VM** with Kamal: fill in `config/deploy.yml` and `.kamal/secrets`, then run `kamal setup`.
3. **Migrate:** `SRC_BUCKET=... SRC_REGION=... SRC_ACCESS_KEY_ID=... SRC_SECRET_ACCESS_KEY=... DST_ENDPOINT=http://<vm>:9000 DST_BUCKET=attachments DST_ACCESS_KEY_ID=... DST_SECRET_ACCESS_KEY=... npm run migrate`
4. **Owned phase:** `TARGET=http://<vm-ip> npm run bench`.

## What to record for the report

| Measurement | Where it comes from |
|---|---|
| Objects, bytes, copy and verify time, throughput | `migrate.mjs` report |
| Mismatches (must be 0 before deleting the source) | `migrate.mjs` report |
| Egress fee avoided or paid | `migrate.mjs` report (`egressFeeIfNotWaived`) |
| PUT/GET latency p50/p95/p99, requests per second, before and after | `bench.mjs` |
| Monthly cost, cloud vs owned; this run's S3 cost; 10 TB projection | `cost` block in `lab-aws.json` (us-east-1 list prices, `OWNED_MONTHLY_USD`) |
