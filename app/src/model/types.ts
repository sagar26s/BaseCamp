export type Provider = 'aws' | 'gcp';

/**
 * How the cloud capacity is bought.
 * - onDemand: list price, pay by the hour, cancel any time
 * - commit1y / commit3y: 1- or 3-year Savings Plans / reserved instances (AWS) or CUDs (GCP)
 */
export type Plan = 'onDemand' | 'commit1y' | 'commit3y';

export type Category =
  | 'compute'
  | 'blockStorage'
  | 'kubernetes'
  | 'database'
  | 'cache'
  | 'search'
  | 'objectStorage'
  | 'cdn'
  | 'egress'
  | 'misc';

export const CATEGORY_LABEL: Record<Category, string> = {
  compute: 'App & job servers',
  blockStorage: 'Block storage (disks)',
  kubernetes: 'Kubernetes control plane',
  database: 'Managed MySQL',
  cache: 'Managed Redis',
  search: 'Search (OpenSearch / Elasticsearch)',
  objectStorage: 'Object storage (files)',
  cdn: 'CDN',
  egress: 'Internet egress',
  misc: 'Other (unitemized)',
};

/** A price that depends on the purchase plan. Units are given by the field that uses it. */
export interface PlanPrice {
  onDemand: number;
  commit1y: number;
  commit3y: number;
}

/** A tiered price: each band applies to usage up to `upTo` (inclusive), in the stated unit. */
export interface Tier {
  upTo: number; // Infinity for the last band
  price: number;
}

export interface LineItem {
  category: Category;
  label: string; // human description, e.g. "2,400 vCPU on m6i (4 GiB/vCPU)"
  monthly: number; // USD per month
  sourceIds: string[];
}

export interface CloudResult {
  provider: Provider;
  plan: Plan;
  lines: LineItem[];
  monthly: number;
  annual: number;
}

/** The workload we price on both clouds: 37signals' 2022 footprint, reconstructed. */
export interface Workload {
  computeVcpu: number;
  blockStorageGB: number;
  k8sClusters: number;
  dbInstances: number; // writer + reader instances, 16 vCPU / 128 GiB each
  dbHaPrimaries: number; // how many of those are HA primaries (GCP needs this split)
  dbStorageGB: number;
  dbIoMillionsPerMonth: number;
  cacheNodes: number; // ElastiCache r6g.2xlarge-equivalent nodes (incl. replicas)
  cacheGiBPerNode: number;
  searchNodes: number; // 8 vCPU / 64 GiB nodes
  searchStorageGB: number;
  objectStorageBilledGB: number; // all copies, e.g. 4 PB unique x 2 regions = 8 PB
  objectNewGBPerMonth: number; // new unique data written per month (drives replication fees)
  cdnTBPerMonth: number;
  egressTBPerMonth: number;
  miscMonthly: number;
}
