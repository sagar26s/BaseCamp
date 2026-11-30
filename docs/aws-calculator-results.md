# AWS Pricing Calculator: official figures vs our model

Every line of Sheet A (`calculator-entry-sheets.md`) was entered into the official AWS Pricing Calculator at <https://calculator.aws> on **1 December 2026**, region **US East (N. Virginia)**, with the settings below. The figures are the calculator's own monthly totals for each service.

## Result

| # | Service | Calculator settings actually used | Calculator / month | Model / month | Model vs calculator |
|---|---|---|---:|---:|---:|
| A1 | Amazon EC2 | 600 × `m6i.xlarge`, Linux, shared tenancy, constant usage, **Compute Savings Plan 1 yr, No upfront** | $61,784.28 | $55,626 | −10.0% |
| A1 | EBS (inside the EC2 line) | gp3, 150 GB per instance, 3,000 IOPS, 125 MB/s | $7,200.00 | $7,200 | 0.0% |
| A2 | Amazon EKS | 6 clusters, standard support | $438.00 | $438 | 0.0% |
| A3 | Aurora MySQL | Aurora Standard, 30 × `db.r6g.4xlarge`, **Reserved 1 yr, No upfront**, 40,000 GB, baseline and peak I/O 19,787/s (= 52 bn I/O per month), RDS Proxy **No**, Database Insights **No**, Extended Support **No** | $44,192.81 | $39,180 | −11.3% |
| A4 | ElastiCache | Redis, node-based, 25 × `cache.r6g.2xlarge`, **Reserved 1 yr, No upfront** | $10,238.25 | $10,238 | 0.0% |
| A5 | OpenSearch | 100 × `r6g.2xlarge.search`, **Reserved 1 yr, No upfront**, 0 dedicated masters, 0 UltraWarm, gp3 800 GB per node, 3,000 IOPS, 250 MB/s (calculator's free minimum at 800 GB) | $43,486.00 | $43,019 | −1.1% |
| A6 | Amazon S3 | S3 Standard 8,000,000 GB (list price) + 80 TB/month outbound to US West (Oregon) for replication | $172,659.20 | $170,150 | −1.5% |
| A8 | Data transfer (entered in the S3 line) | 400 TB/month outbound to Internet | $24,371.20 | $23,791 | −2.4% |
| A7 | CloudFront | Pay as you go, United States edge, 76,800 GB/month out to internet | $5,683.20 | $5,465 | −3.8% |
| A9 | Unitemized remainder | not in the calculator; carried from the 2022 bill | ($5,300) | $5,300 | — |
| | **Total, list S3** | | **$375,353.94** | **$360,407** | **−4.0%** |

(Calculator lines A1–A8 add up to $370,053.94; with the $5,300 unitemized remainder the total is $375,353.94.)

## What this shows

- Our model lands **4.0% below** the official AWS calculator. The model never overstates the cloud bill, so the $8.6M five-year saving it reports is, if anything, conservative.
- Five lines match to within 2.5% (EBS, EKS, ElastiCache, OpenSearch, S3).
- The two gaps come from two lines:
  - **EC2 (−10%)**: the model uses an effective 1-yr committed rate per vCPU close to an EC2 Instance Savings Plan. The calculator setting we used is the more flexible Compute Savings Plan, which costs more. With an EC2 Instance Savings Plan, the calculator line drops toward the model.
  - **Aurora (−11%, about $5k/month)**: the gap is in the reserved-instance and I/O pricing. We have not broken it down further. This is the line to point at if asked "where is your model weakest?"
- With 37signals' private ~55% S3 discount applied by hand to the S3 storage portion (the calculator can't model private deals), the calculator total comes to about **$283k/month**. That is about **$3.4M/year**, close to the published **$3.2M** 2022 AWS bill.

## Public share link

**<https://calculator.aws/#/estimate?id=b9437d58924a2759f4c60c11a77d6400b26a37d4>**

Created 1 Dec 2026. The shared estimate has seven service lines totalling **$370,052.94/month** ($4,440,635.28 over 12 months, no upfront). The $375,354 above is that figure plus the $5,300/month misc line (monitoring, DNS, support and similar), which we add from the model because the calculator has no single service for it.

## GCP

- **GCP calculator (Sheet B)**: entered 1 Dec 2026, see `gcp-calculator-results.md` ($387,495/month incl. misc, model 0.8% higher).

## How to reproduce (about 15 minutes) and get the share link

1. Open <https://calculator.aws> → **Create estimate**. Set the region to **US East (N. Virginia)** on the first service. The calculator defaults to Ohio.
2. Add each service with the settings in the table above. After each one, check that the monthly figure matches the "Calculator / month" column.
3. Watch for these traps, which change the total if left at their defaults:
   - **Aurora**: the purchase option defaults to *All Upfront*, so switch it to **No Upfront**. Also set RDS Proxy, Database Insights and Extended Support to **No**.
   - **OpenSearch**: the defaults add **3 dedicated master** and **2 UltraWarm** nodes. Set both to **0**.
   - **CloudFront**: the default is *Flat Rate*, so switch to **Pay as you go**.
   - **EC2**: the term defaults to *3 year*, so pick **1 year**.
4. Click **View summary** → **Share** → **Agree and continue** → **Copy public link**.
5. Paste the link into the evidence table in `calculator-entry-sheets.md`. Then **Export → PDF/CSV** into `docs/calculator-exports/`.
