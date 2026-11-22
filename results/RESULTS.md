# Experiment results

Generated 2026-11-22 by `app/scripts/run-experiments.ts`. Regenerate with `npm run experiments`.

## E1. 37signals 2022 workload on AWS and GCP, list prices

| Line | AWS On-demand | AWS 1-yr commit | AWS 3-yr commit | GCP On-demand | GCP 1-yr commit | GCP 3-yr commit |
| --- | --- | --- | --- | --- | --- | --- |
| App & job servers | $84,096 | $55,626 | $38,150 | $68,048 | $53,611 | $38,281 |
| Block storage (disks) | $7,200 | $7,200 | $7,200 | $9,000 | $9,000 | $9,000 |
| Kubernetes control plane | $438 | $438 | $438 | $438 | $438 | $438 |
| Managed MySQL | $59,864 | $39,180 | $30,240 | $72,659 | $61,294 | $49,020 |
| Managed Redis | $14,983 | $10,238 | $7,775 | $14,459 | $11,568 | $8,676 |
| Search (OpenSearch / Elasticsearch) | $58,670 | $43,019 | $35,193 | $44,207 | $37,690 | $30,817 |
| Object storage (files) | $170,150 | $170,150 | $170,150 | $177,600 | $177,600 | $177,600 |
| CDN | $5,465 | $5,465 | $5,465 | $4,168 | $4,168 | $4,168 |
| Internet egress | $23,791 | $23,791 | $23,791 | $30,120 | $30,120 | $30,120 |
| Other (unitemized) | $5,300 | $5,300 | $5,300 | $5,300 | $5,300 | $5,300 |
| **Total / month** | **$429,958** | **$360,407** | **$323,702** | **$425,998** | **$390,788** | **$353,419** |
| **Total / year** | **$5,159,492** | **$4,324,885** | **$3,884,418** | **$5,111,982** | **$4,689,456** | **$4,241,028** |

## E2. Five-year TCO: cloud vs owned hardware in colo

Owned side: $700k servers + $1.5M storage, 5-year life, $60k/month colo, no extra staff, $3k/month CDN, $100k/year contingency. Cloud side at list prices (no negotiated storage discount).

| Scope | Provider | Plan | Cloud, 5 yr | Owned, 5 yr | Saved by owning | Break-even month |
| --- | --- | --- | --- | --- | --- | --- |
| Everything | AWS | On-demand | $25.80M | $7.43M | $18.37M | 7 |
| Everything | AWS | 1-yr commit | $21.62M | $7.43M | $14.19M | 9 |
| Everything | AWS | 3-yr commit | $19.42M | $7.43M | $11.99M | 10 |
| Everything | GCP | On-demand | $25.56M | $7.43M | $18.13M | 7 |
| Everything | GCP | 1-yr commit | $23.45M | $7.43M | $16.02M | 8 |
| Everything | GCP | 3-yr commit | $21.21M | $7.43M | $13.78M | 9 |
| Servers only | AWS | On-demand | $15.59M | $4.98M | $10.61M | 4 |
| Servers only | AWS | 1-yr commit | $11.42M | $4.98M | $6.44M | 6 |
| Servers only | AWS | 3-yr commit | $9.21M | $4.98M | $4.23M | 9 |
| Servers only | GCP | On-demand | $14.90M | $4.98M | $9.92M | 4 |
| Servers only | GCP | 1-yr commit | $12.79M | $4.98M | $7.81M | 5 |
| Servers only | GCP | 3-yr commit | $10.55M | $4.98M | $5.57M | 7 |

## E3. Scenario presets

| Preset | AWS / month | GCP / month | Owned / month | Saved vs AWS, 5 yr | Saved vs GCP, 5 yr | Break-even (AWS / GCP) |
| --- | --- | --- | --- | --- | --- | --- |
| 37signals, as it happened | $266,825 | $293,108 | $123,833 | $8.58M | $10.16M | 13 / 11 |
| DHH's Feb 2023 math | $190,257 | $213,188 | $70,000 | $7.22M | $8.59M | 5 / 4 |
| A company starting from zero | $360,407 | $390,788 | $148,833 | $12.69M | $14.52M | 11 / 9 |
| Cloud at its best | $230,119 | $255,739 | $185,778 | $2.66M | $4.20M | 21 / 17 |

- **37signals, as it happened:** AWS on 1-year commitments with their negotiated S3 discount, versus the Dell + Pure Storage hardware they bought, in racks they rent at Deft. No extra staff.
- **DHH's Feb 2023 math:** The compute exit only (S3 stays): $600k of servers over 5 years plus $720k/year of colo, against the non-S3 cloud bill.
- **A company starting from zero:** List-price cloud (no private deal), and an owner who must hire two operations engineers and rents colo racks for the first time.
- **Cloud at its best:** 3-year commitments and the full negotiated storage discount, versus owned hardware with 3 extra engineers and a 3-year refresh cycle.

## E4. Sensitivity (one assumption at a time, around "37signals, as it happened", AWS)

| Assumption | Setting A | 5-yr savings | Setting B | 5-yr savings | Swing |
| --- | --- | --- | --- | --- | --- |
| Cloud purchase plan | 3-yr commit | $6.38M | On-demand | $12.75M | $6.38M |
| Negotiated storage discount | 0% (list) | $14.19M | 55% (37signals) | $8.58M | $5.61M |
| Colocation rent | +50% | $6.78M | Already paid (sunk) | $12.18M | $5.40M |
| Extra ops engineers hired | +4 engineers | $5.58M | None (37signals) | $8.58M | $3.00M |
| Hardware price | +50% | $7.48M | -50% | $9.68M | $2.20M |
| Hardware useful life | 3 years | $7.11M | 7 years | $9.21M | $2.10M |
| Internet egress volume | -50% | $7.98M | +50% | $9.18M | $1.20M |

Base case savings: $8.58M.

## E5. Spiky traffic: peak-to-average ratio at which renting beats owning

Cloud: baseline on 1-yr commitment, peak bought on demand. Owned: app servers sized for the peak. List prices.

| Scope | Hours at peak | Cloud wins once peak ÷ average reaches |
| --- | --- | --- |
| Servers only | 1% | 5× |
| Servers only | 5% | 5× |
| Servers only | 10% | 6× |
| Servers only | 20% | 8× |
| Everything | 1% | 9× |
| Everything | 5% | 9× |
| Everything | 10% | 12× |
| Everything | 20% | 15× |

## E6. Validation against published figures

| Published claim | Published | Model | Difference | Pass |
| --- | --- | --- | --- | --- |
| 2022 AWS bill, total | $3,201,564 | $3,201,895 | +0.0% | yes |
| EC2 / EKS (compute) | $759,983 | $759,168 | -0.1% | yes |
| RDS (Aurora MySQL) | $473,196 | $470,160 | -0.6% | yes |
| OpenSearch | $519,959 | $516,226 | -0.7% | yes |
| ElastiCache (Redis) | $123,852 | $122,859 | -0.8% | yes |
| S3 | $907,838 | $918,810 | +1.2% | yes |
| CloudFront | $66,742 | $65,580 | -1.7% | yes |
| DHH's yearly cost after exit | $840,000 | $840,000 | +0.0% | yes |
| DHH's 5-year compute-exit savings | $7,000,000 | $6,800,000 | -2.9% | yes |
| 5-year S3-exit savings | $4,000,000 | $4,050,000 | +1.3% | yes |
| Combined 5-year savings ("well over $10M") | $10,000,000 | $12,179,473 | atLeast | yes |
| Dell hardware payback (months) | ≤ 12 | 4.2 | atMost | yes |
