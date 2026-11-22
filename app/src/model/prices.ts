import type { PlanPrice, Tier } from './types';

/** Hours in an average month — the convention both AWS and GCP calculators use. */
export const HOURS_PER_MONTH = 730;

const TB = 1000; // GB per TB (decimal, matching AWS tier boundaries)

// ---------------------------------------------------------------------------
// AWS, us-east-1 (N. Virginia). Commit rates are no-upfront Savings Plans /
// reserved instances, expressed as an effective hourly rate.
// ---------------------------------------------------------------------------
export const AWS = {
  /** m6i family: $0.192/h per 4 vCPU on demand; m6i.4xlarge SP $0.508 (1y) / $0.3484 (3y) per 16 vCPU. */
  computePerVcpuHour: {
    onDemand: 0.192 / 4,
    commit1y: 0.508 / 16,
    commit3y: 0.3484 / 16,
  } satisfies PlanPrice,
  ebsGp3PerGBMonth: 0.08,
  eksPerClusterHour: 0.1,
  /** Aurora MySQL db.r6g.4xlarge (16 vCPU, 128 GiB): $2.076/h; 1-yr RI $826/mo; 3-yr RI $528/mo. */
  auroraInstanceHour: {
    onDemand: 2.076,
    commit1y: 826 / 730,
    commit3y: 528 / 730,
  } satisfies PlanPrice,
  auroraStoragePerGBMonth: 0.1,
  auroraIoPerMillion: 0.2,
  /** ElastiCache cache.r6g.2xlarge (8 vCPU, 52.8 GiB). */
  elasticacheNodeHour: { onDemand: 0.821, commit1y: 0.561, commit3y: 0.426 } satisfies PlanPrice,
  /**
   * OpenSearch r6g.2xlarge.search (8 vCPU, 64 GiB) = 2 x r6g.xlarge.search ($0.335/h).
   * Reserved discounts assumed equal to ElastiCache's (32% / 48%) — AWS publishes them per
   * instance; check in the AWS calculator.
   */
  openSearchNodeHour: { onDemand: 0.67, commit1y: 0.67 * 0.68, commit3y: 0.67 * 0.52 } satisfies PlanPrice,
  openSearchGp3PerGBMonth: 0.122,
  /** S3 Standard, per GB-month. */
  s3Tiers: [
    { upTo: 50 * TB, price: 0.023 },
    { upTo: 500 * TB, price: 0.022 },
    { upTo: Infinity, price: 0.021 },
  ] satisfies Tier[],
  /** Data transfer out to the internet, per GB (first 100 GB/month free). */
  egressTiers: [
    { upTo: 100, price: 0 },
    { upTo: 10 * TB, price: 0.09 },
    { upTo: 50 * TB, price: 0.085 },
    { upTo: 150 * TB, price: 0.07 },
    { upTo: Infinity, price: 0.05 },
  ] satisfies Tier[],
  /** CloudFront, North America, per GB (first 1 TB/month free). */
  cloudFrontTiers: [
    { upTo: 1 * TB, price: 0 },
    { upTo: 10 * TB, price: 0.085 },
    { upTo: 50 * TB, price: 0.08 },
    { upTo: 150 * TB, price: 0.06 },
    { upTo: 500 * TB, price: 0.04 },
    { upTo: 1024 * TB, price: 0.03 },
    { upTo: Infinity, price: 0.025 },
  ] satisfies Tier[],
};

// ---------------------------------------------------------------------------
// GCP, us-central1 (Iowa). Commit rates are resource-based CUDs.
// ---------------------------------------------------------------------------
const GiB_PER_GB = 1 / 1.073741824; // GCP bills per GiB; our quantities are in GB
const TiB_IN_GB = 1099.511627776;

export const GCP = {
  /** n2-standard-4: $0.1942/h on demand; $0.1224 (1-yr CUD, -37%); $0.0874 (3-yr CUD, -55%). */
  computePerVcpuHour: {
    onDemand: 0.1942 / 4,
    commit1y: 0.1224 / 4,
    commit3y: 0.0874 / 4,
  } satisfies PlanPrice,
  /**
   * Sustained-use discount: N2 VMs that run all month get up to 20% off on-demand automatically.
   * Applied to on-demand compute only.
   */
  sustainedUseDiscount: 0.2,
  /** Balanced persistent disk, per GB-month (assumption: pd-balanced list price). */
  pdBalancedPerGBMonth: 0.1,
  /** SSD persistent disk, per GB-month (assumption: pd-ssd list price). */
  pdSsdPerGBMonth: 0.17,
  gkePerClusterHour: 0.1,
  /** Cloud SQL Enterprise (MySQL): non-HA and HA vCPU-hour and GiB-hour; CUD -25% / -52%. */
  sqlVcpuHour: { onDemand: 0.0413, commit1y: 0.030975, commit3y: 0.019824 } satisfies PlanPrice,
  sqlMemGiBHour: { onDemand: 0.007, commit1y: 0.00525, commit3y: 0.00336 } satisfies PlanPrice,
  sqlHaVcpuHour: { onDemand: 0.0826, commit1y: 0.06195, commit3y: 0.039648 } satisfies PlanPrice,
  sqlHaMemGiBHour: { onDemand: 0.014, commit1y: 0.0105, commit3y: 0.00672 } satisfies PlanPrice,
  /** Cloud SQL SSD storage per GB-month (HA instances pay twice). Assumption: list price. */
  sqlStoragePerGBMonth: 0.17,
  /** Memorystore for Redis, Standard tier (HA replica included), M5 (>100 GiB), per GiB-hour. */
  redisStandardGiBHour: { onDemand: 0.03, commit1y: 0.024, commit3y: 0.018 } satisfies PlanPrice,
  /** n2-highmem-8 (8 vCPU, 64 GiB) for self-managed Elasticsearch. */
  highmem8Hour: { onDemand: 0.5241, commit1y: 0.33, commit3y: 0.5241 * 0.45 } satisfies PlanPrice,
  /** Cloud Storage Standard, dual-region: $0.022 per GB-month for each region's SKU. */
  gcsPerGBMonthPerCopy: 0.022,
  /** Default replication between the two regions of a dual-region, per GB written. */
  gcsReplicationPerGB: 0.02,
  /** Premium Tier internet egress from North America, per GiB. */
  egressTiersGiB: [
    { upTo: 1024, price: 0.12 },
    { upTo: 10240, price: 0.11 },
    { upTo: Infinity, price: 0.08 },
  ] satisfies Tier[],
  /** Cloud CDN cache egress, North America, per GiB. */
  cdnTiersGiB: [
    { upTo: 10 * 1024, price: 0.08 },
    { upTo: 150 * 1024, price: 0.055 },
    { upTo: 500 * 1024, price: 0.03 },
    { upTo: Infinity, price: 0.02 },
  ] satisfies Tier[],
  cdnCacheFillPerGiB: 0.01,
  /** Share of CDN traffic that misses the cache and is filled from origin (assumption). */
  cdnMissRatio: 0.1,
  GiB_PER_GB,
  TiB_IN_GB,
};

/** Sum a tiered price over `quantity` units. Bands are cumulative upper bounds. */
export function tiered(quantity: number, tiers: Tier[]): number {
  let remaining = quantity;
  let lower = 0;
  let total = 0;
  for (const t of tiers) {
    if (remaining <= 0) break;
    const bandSize = t.upTo - lower;
    const used = Math.min(remaining, bandSize);
    total += used * t.price;
    remaining -= used;
    lower = t.upTo;
  }
  return total;
}
