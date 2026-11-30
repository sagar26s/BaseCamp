# Running the mini-repatriation lab on real AWS: step by step

**For:** Dharm (IT457 team). **Goal:** produce `results/lab-aws.json` by moving a small "attachments" bucket from real AWS S3 to storage we control, the same steps 37signals used to leave S3, at student scale.

**Time:** about 45 minutes the first time. **Cost:** a few US cents at most. A default run sends about 500 upload and 700 download requests and moves about 120 MB. Delete everything afterwards (step 10).

What the runner does, in order:

1. Checks Node.js, installs npm packages, and reads and validates `.env`.
2. **Preflight:** lists the bucket, uploads one test file, reads it back and deletes it. If anything is wrong, it tells you what to fix.
3. **Seeds** 300 files (4 KB to 1 MB, about 104 MB in total) into `s3://<your-bucket>/mini-repatriation-lab/`.
4. **Benchmarks** the attachments service while it runs on S3: 200 uploads and 200 downloads, recording p50/p95/p99 latency and requests per second.
5. **Migrates** everything to owned storage: inventory, then copy with MD5 hashes, then re-read every object to verify it.
6. **Switches** the service to owned storage by changing configuration only, and benchmarks again.
7. **Works out the cost:** what this run cost on S3, S3 vs owned per month, and a 10 TB projection.
8. **Writes** `results/lab-aws.json` (same fields as `results/lab-local.json`, plus a `cost` block) and prints a summary.

---

## Step 0. Try it without AWS first (2 minutes)

You need **Node.js 20 or newer**. Check with `node --version`. If it is missing or too old, install the LTS version from https://nodejs.org, then open a **new** terminal.

```bash
cd basecamp-cloud-exit/lab/mini-repatriation
./lab.sh --dry-run            # Mac / Linux (or: bash lab.sh --dry-run)
```
```bat
cd basecamp-cloud-exit\lab\mini-repatriation
lab-WINDOWS.bat --dry-run     :: Windows (PowerShell: .\lab-WINDOWS.bat --dry-run)
```

On Windows, use `lab-WINDOWS.bat` wherever this guide says `./lab.sh` (all the options are the same). Git Bash can also run `bash lab.sh`.

This runs the **exact same sequence** against a fake S3 on your computer. It does not read `.env`, sends nothing to AWS and leaves `results/` alone. It should end with `Dry run passed.` If it does not, fix that before touching AWS (see Troubleshooting).

## Step 1. AWS account

1. Sign up at https://aws.amazon.com/free. You need a debit or credit card that allows international payments, and a phone number.
   - Accounts created since 15 July 2025 get the **Free plan**: sign-up credits ($100, and up to $200 if you complete some starter activities) for 6 months. This lab uses a few cents of that.
   - Older accounts have the classic 12-month free tier (it includes 5 GB of S3). That is also more than enough.
   - **AWS Academy / Learner Lab** works too. Use the temporary keys it gives you (they start with `ASIA`, plus a session token), skip steps 3 and 4, and put all three values in `.env`.
2. Recommended: **Billing and Cost Management → Budgets → Create budget → "Zero spend budget"**, with your email. AWS then emails you if anything starts costing money.
3. Do **not** create access keys for the root (sign-up) user. Step 3 creates a separate user with access to just one bucket.

## Step 2. Create the bucket (in us-east-1)

1. In the console, set the region (top right) to **US East (N. Virginia) us-east-1**.
2. **S3 → Create bucket**
   - **Bucket name:** must be unique worldwide, lowercase, for example `it457-repat-lab-4821`. Write it down.
   - **Region:** us-east-1
   - Keep **Block all public access** ON, **Bucket Versioning** Disabled (the default) and default encryption as it is.
3. Click **Create bucket**.

## Step 3. IAM user with access to this one bucket only

1. **IAM → Users → Create user**. Name it `it457-lab`. Do **not** tick console access. Click Next.
2. Choose **Attach policies directly**, but attach nothing. Click Next, then **Create user**.
3. Open the user, then **Permissions → Add permissions → Create inline policy → JSON**. Paste the policy below and replace `YOUR-BUCKET-NAME` **in all three places**:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListTheLabBucket",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::YOUR-BUCKET-NAME"
    },
    {
      "Sid": "ReadWriteDeleteOnlyTheLabFolder",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::YOUR-BUCKET-NAME/mini-repatriation-lab/*"
    },
    {
      "Sid": "OptionalLetCleanupDeleteTheEmptyBucket",
      "Effect": "Allow",
      "Action": "s3:DeleteBucket",
      "Resource": "arn:aws:s3:::YOUR-BUCKET-NAME"
    }
  ]
}
```

4. Click Next, name the policy `it457-lab-one-bucket`, then **Create policy**.

What this allows: listing that one bucket, and reading, writing and deleting files **only inside its `mini-repatriation-lab/` folder**. It also allows deleting the bucket itself. You can remove the third block; then you delete the bucket in the console instead. The user cannot touch any other bucket or any other AWS service. If you change `LAB_PREFIX` in `.env`, change `mini-repatriation-lab/` here too.

## Step 4. Access key

1. Still on the user: **Security credentials → Access keys → Create access key**.
2. Use case: **Command Line Interface (CLI)**. Tick the confirmation, then Next, then **Create access key**.
3. Copy the **Access key** (starts with `AKIA`) and the **Secret access key** (40 characters). **AWS shows the secret only once.** Keep the page open until step 5 is done.

**Never** paste the keys into WhatsApp, Discord, the report, a screenshot or any file other than `.env`. If they leak, deactivate the key at once (step 10) and create a new one.

## Step 5. Fill in `.env`

Run the lab once. It creates `.env` from `.env.example` for you:

```bash
./lab.sh            # Windows: lab-WINDOWS.bat
```

Open `lab/mini-repatriation/.env` in a text editor (VS Code or Notepad) and fill in the four required lines:

```ini
AWS_ACCESS_KEY_ID=AKIA................      # from step 4
AWS_SECRET_ACCESS_KEY=........................................
AWS_REGION=us-east-1                        # region CODE, not "N. Virginia"
LAB_BUCKET=it457-repat-lab-4821             # your bucket name from step 2
RUN_LOCATION=laptop in Gandhinagar on home Wi-Fi   # optional, goes into the results note
```

No quotes or spaces are needed. Leave everything else at the defaults. Every setting is explained in `.env.example`: number of files (`LAB_OBJECTS`, 10 to 1000), benchmark size, cost settings, and an optional owned-storage endpoint. `.env` is git-ignored. Check with `git status`: it must **never** be listed.

## Step 6. Preflight

```bash
./lab.sh preflight          # Windows: lab-WINDOWS.bat preflight
```

All four checks should print `ok`, ending with `Preflight passed`. If one fails, the message says what to fix. See also Troubleshooting below.

## Step 7. Run the experiment (your laptop is "our own hardware")

Choose **one**:

```bash
./lab.sh --cleanup              # owned storage = built-in local S3-compatible store (no Docker needed)
./lab.sh --minio --cleanup      # owned storage = real MinIO in Docker (closer to 37signals' setup)
```

For `--minio`, Docker Desktop must be running (Windows/Mac: open it and wait for "Engine running"). The first run downloads the MinIO image.

`--cleanup` deletes the S3 test files right after the results are written, so nothing stays in your bucket. Without it, run `./lab.sh cleanup` yourself afterwards.

It takes 2 to 10 minutes, depending on your internet upload speed. On a slow connection, set `LAB_OBJECTS=100` in `.env`.

### What you should see

```
[1/4] Uploading 300 files to s3://<bucket>/mini-repatriation-lab/projects/ ...
[2/4] Benchmarking the service on AWS S3 (200 uploads + 200 downloads of 64 KB) ...
[3/4] Migrating everything under mini-repatriation-lab/ from S3 to owned storage, then re-reading to verify ...
[4/4] Switching the service to owned storage (config change only) and benchmarking again ...
==================== Summary ====================
  Migrated:              500 objects, 117.6 MB in ... s (... MB/s), verified in ... s
  Mismatches:            0  (safe to delete the source)
  File served after switch: yes
  Before (cloud):        PUT p50 ... ms ...   GET p50 ... ms ...
  After (owned):         PUT p50 ... ms ...   GET p50 ... ms ...
  Cost of this run:      $0.01 worst case ...
  Per month, this data:  S3 $0.0027  vs  owned $0 (own laptop ...)
  At 10 TB:              S3 $230/month, one-time exit egress $891, copy ~... h at this speed
  Results written to:    ../../results/lab-aws.json
SUCCESS.
Schema check: every field of results/lab-local.json is present with the same type (plus the extra "cost" block).
```

What matters: **Mismatches 0** and **File served after switch: yes**. From India to us-east-1, expect the "Before (cloud)" latencies to be much higher than "After (owned)": each request crosses the internet to Virginia and back. That difference is a real finding, so report it with that explanation.

## Step 8 (optional). Run it from a VM in AWS too

This measures from inside a data center: app and S3 in the same region, with no internet in between. Skip it if you are short of time; step 7 is enough for `lab-aws.json`.

1. Keep the laptop result first: `cp ../../results/lab-aws.json ../../results/lab-aws-laptop.json`.
2. **EC2 → Launch instance**, region **us-east-1**:
   - **AMI:** Ubuntu Server 24.04 LTS. **Instance type:** one marked *Free tier eligible* (t3.micro usually; t4g.small also works).
   - **Key pair:** create one and download the `.pem` file. **Security group:** allow SSH from **My IP** only. Storage: 8 to 20 GB is fine.
3. Connect, then install the tools:
   ```bash
   ssh -i it457.pem ubuntu@<public-ip>
   sudo snap install node --classic --channel=22          # Ubuntu's apt Node.js is too old (18)
   sudo apt update && sudo apt install -y git docker.io   # docker only needed for --minio
   sudo usermod -aG docker ubuntu && exit                 # log out so the docker group applies
   ```
4. Copy the lab across. On your **laptop**, from the repository root (works in PowerShell too, since Windows 10+ has `tar`):
   ```bash
   tar --exclude=node_modules --exclude=.env -czf lab.tgz lab/mini-repatriation results/lab-local.json
   scp -i it457.pem lab.tgz ubuntu@<public-ip>:~/
   scp -i it457.pem lab/mini-repatriation/.env ubuntu@<public-ip>:~/
   ```
   On the **VM**:
   ```bash
   mkdir -p repo && tar -xzf lab.tgz -C repo && mv ~/.env repo/lab/mini-repatriation/.env
   cd repo/lab/mini-repatriation
   ```
   (Or `git clone <repo-url>` on the VM; a private repo asks for a GitHub token. Then copy only `.env` across.)
5. On the VM, edit `.env` with `nano .env`: set `RUN_LOCATION=EC2 t3.micro in us-east-1`, `OWNED_MONTHLY_USD=7.59` and `OWNED_COST_LABEL=EC2 t3.micro on-demand`. Then run `bash lab.sh --dry-run`, followed by `bash lab.sh --minio --cleanup` (or leave out `--minio`).
6. On your **laptop**, from the repository root: `scp -i it457.pem ubuntu@<public-ip>:~/repo/results/lab-aws.json results/lab-aws-ec2.json`. Then put the laptop run back as the main file: `cp results/lab-aws-laptop.json results/lab-aws.json`. Delete `.env` on the VM, or just terminate it (next item).
7. **Terminate the instance** (EC2 → Instances → Instance state → Terminate) as soon as you are done.

Running on EC2 also means the S3-to-VM traffic is free (same region): a small example of the "egress tax" that hits you only when data leaves AWS.

## Step 9. Commit the results

```bash
cd ../..                              # repository root
git status                            # .env must NOT appear; results/lab-aws.json should
git add results/lab-aws.json          # plus lab-aws-laptop.json / lab-aws-ec2.json if you made them
git commit -m "Lab: real AWS S3 -> owned storage run (results/lab-aws.json)"
git push
```

Open the JSON before committing. It contains the bucket name, region, timings and costs, and **no keys**. If you ever see `AKIA` or a secret in a file you are about to commit, stop.

Then tell Sagar/Kanishk the headline numbers: mismatches, cloud vs owned p50/p95, MB/s, and the cost lines. They go into the report and slides.

## Step 10. Clean up, then delete the keys

1. **S3 files** (skip if you used `--cleanup`): run `./lab.sh cleanup` (Windows: `lab-WINDOWS.bat cleanup`). It only ever deletes objects under `mini-repatriation-lab/`.
2. **Bucket:** run `./lab.sh cleanup --delete-bucket`. This deletes the bucket only if it is completely empty. Or, in the console: S3 → select bucket → Empty, then Delete.
3. **Local MinIO** (if you used `--minio`): run `./lab.sh cleanup --minio`. This removes the container and its data volume.
4. **Access key:** IAM → Users → `it457-lab` → Security credentials → Access keys → **Actions → Deactivate → Delete**. Then delete the user too.
5. **EC2** (if used): make sure the instance shows *Terminated*, and that no EBS volume is left under EC2 → Volumes.
6. Delete `lab/mini-repatriation/.env` from your laptop (the key in it is dead now anyway).
7. A day later, check **Billing → Bills** shows $0.00 (or a few cents of credits).

---

## Troubleshooting

| Message | What it means / fix |
|---|---|
| `AccessDenied` / HTTP 403 | The key works but the policy does not allow it. Check that the bucket name in all three places of the step 3 policy matches `LAB_BUCKET` exactly, and that `LAB_PREFIX` is still `mini-repatriation-lab/`. Policy changes take a few seconds to apply. |
| `InvalidAccessKeyId` | Wrong or deleted access key ID. Copy it again, or create a new key. |
| `SignatureDoesNotMatch` | The ID is right but the secret is wrong (half pasted, or with a space). Paste it again or make a new key. |
| `PermanentRedirect` / `AuthorizationHeaderMalformed` / "not in us-east-1" | **Region mismatch.** The bucket is in another region. The message tells you which; set `AWS_REGION` to that code. |
| `NoSuchBucket` | Typo in `LAB_BUCKET`, or the bucket was created in another account. |
| `RequestTimeTooSkewed` | **Your clock is wrong.** Windows: Settings → Time & language → Date & time → *Set time automatically* and *Sync now*. Mac: System Settings → General → Date & Time → automatic. Linux: `sudo timedatectl set-ntp true`. |
| `There are already N objects under ...` | An earlier run left files. Run `./lab.sh cleanup`, then run again. |
| `Docker is installed but not running` | Start Docker Desktop and wait for "Engine running". Linux: `sudo systemctl start docker`. Or run without `--minio`. |
| `permission denied ... docker.sock` | Linux: `sudo usermod -aG docker $USER`, then log out and in. |
| `Port 9000 is already in use` | Something else (maybe `docker compose up` from this folder) uses it. Run `docker compose down`, or run with `MINIO_PORT=9100 ./lab.sh --minio`. |
| `docker run failed ... Docker Hub` | No internet access to Docker Hub (campus Wi-Fi often blocks it). Use a hotspot, or run without `--minio`. |
| `ENOTFOUND` / `ETIMEDOUT` | No connection to AWS. Campus Wi-Fi or a VPN/proxy may block it; try a phone hotspot. |
| `Node.js ... too old` | Install Node.js 20+ (LTS). Ubuntu VM: `sudo snap install node --classic --channel=22`. |
| `./lab.sh: Permission denied` | Run `bash lab.sh ...`, or `chmod +x lab.sh` once. |
| Windows: `'lab-WINDOWS.bat' is not recognized` | You are not in `lab\mini-repatriation`, or in PowerShell you need `.\lab-WINDOWS.bat`. |

Still stuck? Run `./lab.sh preflight` and send the team the output. It never prints your secret; the key ID is shown masked.

---

## What to say in the viva (5 lines)

1. "We repeated the 37signals S3 exit at small scale: a real S3 bucket, about 120 MB of attachments, moved to storage we run ourselves (MinIO), with inventory, copy and checksum verification. Zero mismatches before we would delete the source."
2. "The application did not change. Switching storage was a configuration change (endpoint and keys), because we coded against the S3 API. That is how 37signals moved to Pure Storage's S3-compatible arrays."
3. "Latency: from India, every S3 request crosses the internet to us-east-1, so the cloud-phase p50 was [X] ms against [Y] ms on local storage. Running the app next to its storage matters more than the brand of storage."
4. "Cost: at lab scale S3 costs fractions of a cent and any VM costs more, so renting wins when you are small. At 10 TB it is about $230 a month for storage plus about $890 one-time egress just to leave, and 37signals had petabytes. AWS waived about $250k of exit egress for them."
5. "So the lab supports our calculator's conclusion: owning wins for large, steady workloads, but the exit itself (egress fees, copy time of [Z] hours per 10 TB at our measured speed, and verification) is a real project cost you have to plan for."
