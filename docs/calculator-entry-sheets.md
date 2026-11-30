# Pricing-calculator entry sheets

The exercise asks us to "use the provider pricing calculators to model the case's workload on two providers". These sheets turn the reconstructed 37signals workload into exact entries for:

- **AWS Pricing Calculator:** https://calculator.aws/#/ (region **US East (N. Virginia)**)
- **Google Cloud Pricing Calculator:** https://cloud.google.com/products/calculator (region **us-central1 (Iowa)**)

For each sheet: build the estimate, press **Share** (AWS) or **Share → Copy link** (GCP), paste the link into the table at the bottom, and export a PDF or CSV into `docs/calculator-exports/`. Then compare the calculator total with our model's total. A difference of a few percent is expected; larger gaps usually mean a field was left at its default.

> Why the 37signals "actual" bill can't be typed in: they had a private four-year S3 deal (about 55% off list) that no public calculator offers. Price S3 at list in the calculator, then apply the discount by hand. The web app's discount slider does the same.

---

## Sheet A — AWS (us-east-1), 1-year commitments

| # | Service in calculator | Settings | Model expects / month |
|---|---|---|---|
| A1 | **Amazon EC2** | Linux · `m6i.xlarge` (4 vCPU, 16 GiB) · **600 instances** · 100% utilization · Pricing: **Compute Savings Plans, 1 year, No upfront** · EBS: gp3, **150 GB per instance** | Compute $55,626 + EBS $7,200 |
| A2 | **Amazon EKS** | **6 clusters**, standard support, 730 h | $438 |
| A3 | **Amazon Aurora MySQL-Compatible** | Aurora Standard · `db.r6g.4xlarge` · **30 instances** · Pricing: **Reserved, 1 year, No upfront** · Storage **40,000 GB** · I/O **52,000 million / month** | $39,180 |
| A4 | **Amazon ElastiCache** | Redis OSS · node-based · `cache.r6g.2xlarge` · **25 nodes** · Reserved 1 year, No upfront | $10,238 |
| A5 | **Amazon OpenSearch Service** | `r6g.2xlarge.search` · **100 data nodes** · Reserved 1 year · gp3 **800 GB per node** (80,000 GB total) | $43,019 |
| A6 | **Amazon S3** | S3 Standard · **8,000 TB** (8 PB, all copies) · plus cross-region replication of **80 TB / month** | $170,150 at list (×0.45 = $76,567 with the 37signals deal) |
| A7 | **Amazon CloudFront** | North America · **75 TB / month** data transfer out | $5,465 |
| A8 | **Data Transfer** | Outbound to internet from us-east-1 · **400 TB / month** | $23,791 |
| A9 | (not in calculator) | Load balancers, NAT, monitoring, DNS: unitemized remainder of the 2022 bill | $5,300 |
| | | **Model total, list S3** | **$360,407 / month** |
| | | **Model total, with the 55% S3 deal** | **$266,825 / month (≈ $3.20M / year, matching the published bill)** |

Repeat A1 to A5 with **On-Demand** and with **3-year** commitments to fill the plan comparison (model: $429,958 and $323,702 per month at list S3).

---

## Sheet B — Google Cloud (us-central1), 1-year CUDs

| # | Product in calculator | Settings | Model expects / month |
|---|---|---|---|
| B1 | **Compute Engine** | `n2-standard-4` · **600 instances** · 730 h/month · Committed use: **1 year** · Boot/data disk: Balanced PD **150 GB per instance** | Compute $53,611 + disk $9,000 |
| B2 | **Google Kubernetes Engine** | **6 Standard clusters** (cluster management fee only; nodes are in B1) | $438 |
| B3 | **Cloud SQL for MySQL** | Enterprise edition · **10 instances with High availability** (16 vCPU, 128 GB, **4,000 GB SSD** each) + **20 read replicas** (16 vCPU, 128 GB, 4,000 GB SSD each) · CUD **1 year** | $61,294 |
| B4 | **Memorystore for Redis** | **Standard tier** · total **660 GB** (for example 3 instances × 220 GB) · CUD 1 year | $11,568 |
| B5 | **Compute Engine** (search) | GCP has no managed OpenSearch, so: `n2-highmem-8` · **100 instances** · CUD 1 year · SSD PD **800 GB per instance** | $37,690 |
| B6 | **Cloud Storage** | Standard · **dual-region** · **4,000 TB** of data (billed in both regions = 8 PB of copies) · replication **80 TB / month** | $177,600 at list (×0.45 = $79,920 with the same deal) |
| B7 | **Cloud CDN** | Cache egress to North America **75 TB / month** · cache fill 10% | $4,168 |
| B8 | **Networking → Internet egress** | Premium Tier, from us-central1 to North America · **400 TB / month** | $30,120 |
| B9 | (not in calculator) | Same $5,300 allowance as AWS | $5,300 |
| | | **Model total, list storage** | **$390,788 / month** |

Repeat with on-demand (no commitment; GCP applies sustained-use discounts to N2 automatically) and 3-year CUDs (model: $425,998 and $353,419 per month).

---

## Sheet C — Owned hardware in colocation (no public calculator)

| Item | Value | Source |
|---|---|---|
| Dell PowerEdge R7625 servers (about 4,000 vCPU, 7,680 GB RAM, 384 TB NVMe) | $700,000 (planned $600,000) | DHH, Oct 2024 / Feb 2023 posts |
| Pure Storage FlashBlade, 18 PB across two sites | $1,500,000 | DHH, Mar 2025 |
| Pure Storage warranty and support | about $950,000 over 5 years | DHH, Mar 2025 |
| Colocation at Deft: 8 cabinets, power, bandwidth, both sites | $60,000 / month | DHH, Feb 2023; Network World |
| Hardware useful life | 5 years (DHH expects 5 to 7) | DHH, Oct 2024 |
| Extra operations staff | 0 (37signals' claim; a slider in the app) | DHH, FAQ |
| Third-party CDN | $3,000 / month (team assumption) | — |
| Contingency reserve | $500,000 over 5 years | DHH, Feb 2023 |
| **Average monthly cost of owning** | **$123,833** | model |

---

## Evidence table (fill in after saving each estimate)

| Estimate | Calculator total / month | Model total / month | Difference | Share link | Export file |
|---|---|---|---|---|---|
| AWS, 1-yr commit, list S3 | **$375,354** (entered 1 Dec 2026, see `aws-calculator-results.md`) | $360,407 | model 4.0% lower | [calculator.aws estimate](https://calculator.aws/#/estimate?id=b9437d58924a2759f4c60c11a77d6400b26a37d4) ($370,053 in the calculator + $5,300 misc) | `calculator-exports/aws-1yr-commit-list-s3.md`; PDF downloaded 1 Dec |
| AWS, on-demand | **$433,192** ($427,892 in the calculator + $5,300 misc) | $429,958 | model 0.7% lower | totals only, see `calculator-variants.md` | — |
| AWS, 3-yr commit | **$332,505** ($318,772/mo + $303,600 Aurora upfront ÷ 36, + $5,300 misc) | $323,702 | model 2.6% lower | totals only, see `calculator-variants.md` | — |
| GCP, 1-yr CUD, list storage | **$387,495** (entered 1 Dec 2026, see `gcp-calculator-results.md`) | $390,788 | model 0.8% higher | [GCP estimate](https://cloud.google.com/products/calculator/estimate-preview/CiQyZjMzZjY1Yy1hZTMyLTQyODMtYWQxYy0yYzgwZjc5NmNkZmQQAQ%3D%3D) ($382,195 in the calculator + $5,300 misc) | `gcp-calculator-results.md`; CSV downloaded 1 Dec |
| GCP, on-demand (with sustained-use discounts) | **$421,210** ($415,910 + $5,300 misc) | $425,998 | model 1.1% higher | [GCP estimate](https://cloud.google.com/products/calculator/estimate-preview/CiQ2MTUyYzcwMS04NzU0LTRjYTctYjYxYi05M2I3OTIwY2EzMzMQAQ%3D%3D) | — |
| GCP, 3-yr CUD | **$351,463** ($346,163 + $5,300 misc) | $353,419 | model 0.6% higher | [GCP estimate](https://cloud.google.com/products/calculator/estimate-preview/CiRmNjkxMjliMy0zYzAwLTQ3ZTktYTNhZC1jZmIzOWM1NWZhMWEQAQ%3D%3D) | — |
