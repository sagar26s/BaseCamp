# Google Cloud Pricing Calculator: Sheet B entered (1 Dec 2026)

**Public link:** <https://cloud.google.com/products/calculator/estimate-preview/CiQyZjMzZjY1Yy1hZTMyLTQyODMtYWQxYy0yYzgwZjc5NmNkZmQQAQ%3D%3D>

Region us-central1 (Iowa), with Cloud Storage dual-region nam4 (Iowa + South Carolina). 1-year resource-based committed use discounts, list storage prices. Raw figures: `results/gcp-calculator-official.json`.

| # | Line (Sheet B) | Calculator / month | Model / month | Gap |
|---|---|---|---|---|
| B1 | Compute Engine: 600 × n2-standard-4, 150 GB balanced PD each, CUD 1 yr | $62,595.43 | $62,611 | −0.0% |
| B2 | GKE: 6 Standard clusters (management fee) | $445.11 | $438 | +1.6% |
| B3 | Cloud SQL MySQL Enterprise: 10 HA primaries + 20 read replicas, 16 vCPU / 104 GB / 4,000 GB SSD each, CUD 1 yr | $57,614.72 | $61,294 | −6.0% |
| B4 | Memorystore for Redis, Standard tier, 660 GB, CUD 1 yr | $11,563.20 | $11,568 | −0.0% |
| B5 | Compute Engine (search): 100 × n2-highmem-8, 800 GB SSD PD each, CUD 1 yr | $37,699.93 | $37,690 | +0.0% |
| B6 | Cloud Storage Standard, dual-region nam4, 4,000,000 GiB + 80,000 GiB written/month | $177,600.00 | $177,600 | 0.0% |
| B7 | Cloud CDN: 76,800 GiB to North America + 7,680 GiB cache fill | $4,556.80 | $4,168 | +9.3% |
| B8 | Internet egress, Premium tier, us-central1 → North America, 363.8 TiB (= 400 TB) | $30,119.82 | $30,120 | −0.0% |
| | **Calculator total** | **$382,195.01** | | |
| B9 | Misc allowance (not in calculator, same as AWS) | $5,300 | $5,300 | |
| | **Total** | **$387,495.01** | **$390,788** | **−0.8%** |

## Why the gaps

- **Cloud SQL (−6%)**: a custom Cloud SQL machine with 16 vCPUs can have at most 104 GB of memory (6.5 GB per vCPU). The model assumed 128 GB, so the calculator line is cheaper. 20 non-HA replicas cost exactly the same as 10 HA primaries, because HA doubles both compute and storage.
- **Cloud CDN (+9%)**: we entered 75 TiB (76,800 GiB) plus 10% cache fill. The model's $4,168 used 75 decimal TB and no fill charge.
- **Egress**: the calculator's field is in TiB, so 400 decimal TB was entered as 363.8 TiB. With 400 TiB the line would read $33,085.

## Reproduce

Open <https://cloud.google.com/products/calculator>, **Add to estimate** for each product, and use the settings in the table. Things to watch for:

- **Memorystore** defaults to Redis *Cluster*. Switch the service type to *Memorystore for Redis* and pick the Standard tier.
- **Cloud Storage** defaults to a single region. Choose *Dual-region (predefined)* → *Iowa and South Carolina (nam4)*, not the asia1 default.
- **Networking** defaults to *IP Address*. Switch to *Data Transfer* and pick Premium tier with North America as the destination.
- **Cloud SQL**: turn High Availability off on the replica item, and pick *Cloud SQL CUD - 1 Year*. The default is None.
- **Compute Engine**: pick *Resource-based CUD - 1 year*, not the Compute Flexible CUD.

Then **Share → Copy link**. GCP shows no terms dialog.
