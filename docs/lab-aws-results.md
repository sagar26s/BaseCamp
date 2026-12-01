# Mini-repatriation lab on real AWS S3 (1 Dec 2026)

Raw output: [`results/lab-aws.json`](../results/lab-aws.json). Runner and steps: [`lab/mini-repatriation/DHARM-GUIDE.md`](../lab/mini-repatriation/DHARM-GUIDE.md).

## Setup

- **Cloud side:** a real S3 bucket in **AWS Sydney (ap-southeast-2)**. The new AWS Free plan restricts an account to one region, and AWS assigned Sydney, so we couldn't use us-east-1. Access was through an IAM user limited to one folder of one bucket.
- **Owned side:** an S3-compatible store (s3rver) running on the same laptop, standing in for 37signals' own storage.
- **Client:** the lab's attachments service, run from a laptop in Gandhinagar, India.
- **Workload:** 300 "attachment" files, 4 KB to 1 MB (104 MB). The benchmark is 200 uploads and 200 downloads of 64 KB, with 8 in parallel.
- **Costs** are priced at us-east-1 list rates, the same price book as the cost model, so they stay comparable.

## Results

| Measure | S3 (Sydney) | Owned storage | Change |
|---|---|---|---|
| Upload latency p50 / p95 / p99 | 200.8 / 362.9 / 1,069.3 ms | 45.5 / 66.6 / 118.8 ms | 4.4× / 5.5× / 9.0× faster |
| Download latency p50 / p95 / p99 | 194.8 / 362.1 / 518.6 ms | 34.9 / 44.9 / 52.1 ms | 5.6× / 8.1× / 9.9× faster |
| Throughput, uploads / downloads | 33.0 / 35.6 req/s | 162.9 / 222.4 req/s | 4.9× / 6.2× |
| Errors | 0 of 400 | 0 of 400 | |

**Migration:** 500 objects (117.6 MB) copied in 29.5 s at 4 MB/s, then re-read and verified by MD5 in 3.5 s. **0 mismatches.** After a configuration-only switch, the service served the migrated files from owned storage.

**Cost** (us-east-1 list prices): this run cost at most $0.0146 (requests $0.0028, transfer out $0.0118), with $0.00 actually billed on the Free plan. Storing this data costs $0.0027/month on S3 vs $0 on hardware already owned. Scaled to **10 TB**: S3 storage is about $230/month, exiting costs about $891 in one-time egress, and copying at this run's speed would take about 694 hours (about 29 days).

## What it shows

1. **Repatriation can be done safely, step by step.** Inventory, copy with checksums, verify every object, then switch by configuration. This is the same sequence 37signals used to leave S3, and it gave zero data loss here.
2. **Most of the cloud latency is distance.** The S3 numbers include a round trip from India to Australia on every request. Storage next to the application removes that, so p50 improves 4–6× and the slow tail (p99) improves about 9–10×. In 37signals' setup the application servers sit in the same racks as the storage arrays, which is the effect this lab reproduces at small scale.
3. **Exit cost is time as well as money.** At home-broadband speed, 10 TB would take about a month to move. A real exit needs a fast link, parallel copying and a planned cut-over. 37signals moved petabytes over months.

## Limits

- The owned store shares a machine with the client, so its numbers are a best case with no network hop. A server in a colocation rack would add a few milliseconds.
- One run from one location. Latency to S3 depends on the user's internet path at the time.
- The bucket is in Sydney, not us-east-1, because of the Free plan's one-region limit. From India, Virginia would be further away and show higher latency, so Sydney gives a conservative result.
