import type { Workload } from './types';

/**
 * 37signals' 2022 cloud footprint, reconstructed.
 *
 * 37signals published spend per service but not instance counts. We chose quantities that,
 * priced at AWS 1-year commitment rates, reproduce each published service line (see
 * PUBLISHED_2022 and the validation tests). That is the "calibration" step: the workload is
 * inferred from the bill, then re-priced on GCP and against owned hardware.
 */
export const WORKLOAD_2022: Workload = {
  computeVcpu: 2400, // app + job servers for HEY, legacy apps and staging (EKS on EC2)
  blockStorageGB: 90_000,
  k8sClusters: 6,
  dbInstances: 30, // Aurora MySQL, db.r6g.4xlarge-equivalent (writers + readers)
  dbHaPrimaries: 10,
  dbStorageGB: 40_000,
  dbIoMillionsPerMonth: 52_000,
  cacheNodes: 25,
  cacheGiBPerNode: 52.82,
  searchNodes: 100,
  searchStorageGB: 80_000,
  objectStorageBilledGB: 8_000_000, // "8 petabytes of files in S3, fully replicated across several regions"
  objectNewGBPerMonth: 80_000, // ~8 PB (2022) -> ~10 PB (2024) total, i.e. ~80 TB/month of new copies
  cdnTBPerMonth: 75,
  egressTBPerMonth: 400,
  miscMonthly: 5_300,
};

/** What 37signals actually published. Used for validation; never as model inputs. */
export const PUBLISHED_2022 = {
  total: 3_201_564,
  s3: 907_838,
  ec2Eks: 759_983,
  openSearch: 519_959,
  rds: 473_196,
  elastiCache: 123_852,
  cloudFront: 66_742,
  heyProduction: 1_066_150,
  /** Everything except S3 — the part the 2023 exit targeted. */
  nonS3: 2_300_000,
};

/**
 * 37signals did not pay S3 list price: it had a four-year commitment signed in 2021.
 * We back out the effective discount from the published S3 line vs. list price.
 */
export const S3_PRIVATE_DISCOUNT_2022 = 0.55;

/** The plan and results DHH published. Again: for validation and the "replicate DHH" preset. */
export const PUBLISHED_PLAN = {
  dellHardwarePlanned: 600_000,
  dellHardwareActual: 700_000,
  hardwareLifeYears: 5,
  coloMonthly: 60_000,
  annualAfterExit: 840_000,
  savingsPerYearClaim: 1_500_000,
  contingencyFiveYears: 500_000,
  fiveYearSavingsClaim: 7_000_000,
  cloudBill2024: 1_300_000, // all S3
  annualSavings2024: 2_000_000, // "almost $2M/year"
  pureStorageHardware: 1_500_000,
  pureSupportFiveYears: 950_000, // "a bit less than a million over five years"
  s3ExitFiveYearSavingsClaim: 4_000_000,
  combinedFiveYearClaim: 10_000_000,
  egressWaived: 250_000,
  capacity: { vcpu: 4000, ramGB: 7680, nvmeTB: 384 },
};
