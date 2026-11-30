# On-demand and 3-year calculator runs (1 Dec 2026)

Same workload as Sheets A and B. Only the pricing option changes. All totals below include the $5,300/month misc allowance from the model. Raw figures: `results/calculator-variants.json`.

| Scenario | Calculator total / month | Model / month | Gap |
|---|---|---|---|
| AWS on-demand | $433,192 | $429,958 | model 0.7% lower |
| AWS 1-yr (Sheet A) | $375,354 | $360,407 | model 4.0% lower |
| AWS 3-yr | $332,505 | $323,702 | model 2.6% lower |
| GCP on-demand (sustained-use discounts on) | $421,210 | $425,998 | model 1.1% higher |
| GCP 1-yr CUD (Sheet B) | $387,495 | $390,788 | model 0.8% higher |
| GCP 3-yr CUD | $351,463 | $353,419 | model 0.6% higher |

All six calculator runs land within 4% of the model, and the ranking is the same in both: on-demand > 1-yr > 3-yr, and AWS ≈ GCP.

## AWS lines

| Line | On-demand | 3-yr |
|---|---|---|
| EC2 600 × m6i.xlarge + 150 GB gp3 | $91,296.00 | $49,848.06 (Compute SP, 3 yr, no upfront) |
| Aurora 30 × db.r6g.4xlarge + 40 TB, IO | $59,864.45 | $22,833.74/mo + $303,600 upfront (RI 3 yr Partial Upfront: AWS offers no No-Upfront 3-yr option for Aurora) |
| ElastiCache 25 × cache.r6g.2xlarge | $14,983.25 | $7,774.50 (RI 3 yr, no upfront) |
| OpenSearch 100 × r6g.2xlarge + 800 GB gp3 | $58,597.00 | $35,164.00 (RI 3 yr, no upfront) |
| EKS, S3 + egress, CloudFront | $203,151.60 | $203,151.60 |
| **Calculator total** | **$427,892.30** | **$318,771.90/mo + $303,600 upfront = $327,205.23 effective** |

How we made them: we opened the saved Sheet A estimate, clicked **Update estimate**, and changed only the pricing option on EC2, Aurora, ElastiCache and OpenSearch. The service descriptions still say "1-yr". AWS needs a person to click "Agree and continue" before it makes a public link, so these two variants have totals but no share link.

## GCP lines

| Line | On-demand | 3-yr CUD |
|---|---|---|
| Compute Engine 600 × n2-standard-4 + disk | $76,864.62 (SUD) | $47,286.46 |
| Compute Engine (search) 100 × n2-highmem-8 + SSD | $44,116.88 (SUD) | $30,816.90 |
| Cloud SQL primaries + replicas | $67,752.96 | $46,665.42 |
| Memorystore Redis 660 GB | $14,454.00 | $8,672.40 |
| GKE, Cloud Storage, CDN, egress | $212,721.73 | $212,721.73 |
| **Calculator total** | **$415,910.19** | **$346,162.91** |

Links: [on-demand](https://cloud.google.com/products/calculator/estimate-preview/CiQ2MTUyYzcwMS04NzU0LTRjYTctYjYxYi05M2I3OTIwY2EzMzMQAQ%3D%3D), [3-yr](https://cloud.google.com/products/calculator/estimate-preview/CiRmNjkxMjliMy0zYzAwLTQ3ZTktYTNhZC1jZmIzOWM1NWZhMWEQAQ%3D%3D).

Watch out: the GCP calculator leaves **"Add sustained use discounts" off** by default. Without it, on-demand compute is about $24k/month higher than GCP actually bills.
