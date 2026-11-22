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

## 3. The real experiment: AWS S3 to a VM you control

You need an AWS free-tier account (S3) and one Linux VM, for example an Oracle Cloud Always Free instance. Only you can create these accounts.

1. **Cloud phase.** Create an S3 bucket and run the service against it on your laptop:
   ```bash
   S3_BUCKET=<your-bucket> S3_REGION=ap-south-1 S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=... npm start
   TARGET=http://localhost:3000 N=200 SIZE_KB=64 npm run bench     # record p50/p95
   ```
2. **Stand up owned storage on the VM** with Kamal: fill in `config/deploy.yml` and `.kamal/secrets`, then `kamal setup`.
3. **Migrate:**
   ```bash
   SRC_BUCKET=<your-bucket> SRC_REGION=ap-south-1 SRC_ACCESS_KEY_ID=... SRC_SECRET_ACCESS_KEY=... \
   DST_ENDPOINT=http://<vm-ip>:9000 DST_BUCKET=attachments DST_ACCESS_KEY_ID=... DST_SECRET_ACCESS_KEY=... \
   REPORT=../../results/lab-aws.json npm run migrate
   ```
   The report shows objects, bytes, throughput, mismatches, and what the egress would have cost at $0.09/GB.
4. **Owned phase.** Benchmark the deployed service: `TARGET=http://<vm-ip> npm run bench`.
5. **Cost.** Put the S3 bill (storage, requests, egress) and the VM's monthly cost side by side in the report. Do the same for a "what if we had 10 TB" projection using the calculator's price book.

## What to record for the report

| Measurement | Where it comes from |
|---|---|
| Objects, bytes, copy and verify time, throughput | `migrate.mjs` report |
| Mismatches (must be 0 before deleting the source) | `migrate.mjs` report |
| Egress fee avoided or paid | `migrate.mjs` report (`egressFeeIfNotWaived`) |
| PUT/GET latency p50/p95/p99, requests per second, before and after | `bench.mjs` |
| Monthly cost, cloud vs VM | AWS bill / calculator vs VM price |
