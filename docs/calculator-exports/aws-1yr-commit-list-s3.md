# AWS Pricing Calculator: 1-year commitment, list-price S3

Copied from the calculator's estimate summary page on 1 Dec 2026.
Public link: <https://calculator.aws/#/estimate?id=b9437d58924a2759f4c60c11a77d6400b26a37d4>

| | |
|---|---|
| Upfront cost | 0.00 USD |
| Monthly cost | **370,052.94 USD** |
| Total 12 months cost | 4,440,635.28 USD |

| Service | Description | Region | Monthly (USD) | Key settings |
|---|---|---|---|---|
| Amazon EC2 | A1 Compute: 600 x m6i.xlarge, Compute Savings Plan 1-yr no upfront, 150 GB gp3 each | US East (N. Virginia) | 68,984.28 | Linux, shared tenancy, 600 instances, Compute Savings Plans 1yr No Upfront, EBS 150 GB gp3 |
| Amazon EKS | A2 EKS control plane (6 clusters) | US East (N. Virginia) | 438.00 | 6 clusters |
| Amazon Aurora MySQL-Compatible | A3 Aurora MySQL: 30 x db.r6g.4xlarge, 1-yr reserved, 40 TB | US East (N. Virginia) | 44,192.81 | Aurora Standard, 30 nodes, Reserved 1yr No Upfront, 40,000 GB storage |
| Amazon ElastiCache | A4 Redis cache: 25 x cache.r6g.2xlarge, 1-yr reserved | US East (N. Virginia) | 10,238.25 | Redis, 25 nodes, Reserved 1yr No Upfront |
| Amazon OpenSearch Service | A5 OpenSearch: 100 x r6g.2xlarge.search, 1-yr reserved, 800 GB gp3 each | US East (N. Virginia) | 43,486.00 | 100 data nodes Reserved No Upfront 1yr, 0 masters, 0 UltraWarm, 800 GB gp3 / 3000 IOPS / 250 MBps per node |
| Amazon S3 | A6+A7 S3 Standard 8 PB (list price) + egress 400 TB internet, 80 TB inter-region | US East (N. Virginia) | 197,030.40 | S3 Standard 8,000,000 GB; outbound Internet 400 TB, US West (Oregon) 80 TB |
| Amazon CloudFront | A8 CloudFront: 76,800 GB/month US edge (pay as you go) | US East (N. Virginia) | 5,683.20 | US data transfer out 76,800 GB |

The model adds a $5,300/month misc allowance (not a calculator service), giving the $375,354 used in the evidence table.
