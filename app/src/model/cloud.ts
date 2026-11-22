import { AWS, GCP, HOURS_PER_MONTH as H, tiered } from './prices';
import type { CloudResult, LineItem, Plan, Provider, Workload } from './types';

export interface CloudOptions {
  /** Negotiated discount on object storage (0..1). 37signals had ~55% via a 4-year commit. */
  storageDiscount?: number;
  /** Extra vCPU-hours per month bought on demand to cover traffic peaks (spiky-load scenario). */
  burstVcpuHoursPerMonth?: number;
}

const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 0 });

export function priceCloud(
  provider: Provider,
  plan: Plan,
  w: Workload,
  opts: CloudOptions = {},
): CloudResult {
  const lines = provider === 'aws' ? priceAws(plan, w, opts) : priceGcp(plan, w, opts);
  const monthly = lines.reduce((s, l) => s + l.monthly, 0);
  return { provider, plan, lines, monthly, annual: monthly * 12 };
}

function priceAws(plan: Plan, w: Workload, opts: CloudOptions): LineItem[] {
  const disc = opts.storageDiscount ?? 0;
  const burst = (opts.burstVcpuHoursPerMonth ?? 0) * AWS.computePerVcpuHour.onDemand;
  const s3List =
    tiered(w.objectStorageBilledGB, AWS.s3Tiers) + w.objectNewGBPerMonth * 0.02; // + cross-region replication transfer
  return [
    {
      category: 'compute',
      label: `${fmt(w.computeVcpu)} vCPU on EC2 m6i (4 GiB/vCPU)${burst ? ' + on-demand burst' : ''}`,
      monthly: w.computeVcpu * AWS.computePerVcpuHour[plan] * H + burst,
      sourceIds: ['awsEc2'],
    },
    {
      category: 'blockStorage',
      label: `${fmt(w.blockStorageGB)} GB EBS gp3`,
      monthly: w.blockStorageGB * AWS.ebsGp3PerGBMonth,
      sourceIds: ['awsEbs'],
    },
    {
      category: 'kubernetes',
      label: `${w.k8sClusters} EKS clusters`,
      monthly: w.k8sClusters * AWS.eksPerClusterHour * H,
      sourceIds: ['awsEks'],
    },
    {
      category: 'database',
      label: `${w.dbInstances} x Aurora MySQL db.r6g.4xlarge, ${fmt(w.dbStorageGB)} GB, ${fmt(w.dbIoMillionsPerMonth)}M I/O`,
      monthly:
        w.dbInstances * AWS.auroraInstanceHour[plan] * H +
        w.dbStorageGB * AWS.auroraStoragePerGBMonth +
        w.dbIoMillionsPerMonth * AWS.auroraIoPerMillion,
      sourceIds: ['awsAurora', 'awsAuroraStorage'],
    },
    {
      category: 'cache',
      label: `${w.cacheNodes} x ElastiCache cache.r6g.2xlarge`,
      monthly: w.cacheNodes * AWS.elasticacheNodeHour[plan] * H,
      sourceIds: ['awsElasticache'],
    },
    {
      category: 'search',
      label: `${w.searchNodes} x OpenSearch r6g.2xlarge.search, ${fmt(w.searchStorageGB)} GB gp3`,
      monthly:
        w.searchNodes * AWS.openSearchNodeHour[plan] * H + w.searchStorageGB * AWS.openSearchGp3PerGBMonth,
      sourceIds: ['awsOpenSearch'],
    },
    {
      category: 'objectStorage',
      label: `S3 Standard, ${fmt(w.objectStorageBilledGB / 1e6)} PB billed (all copies)${disc ? `, ${Math.round(disc * 100)}% negotiated discount` : ''}`,
      monthly: s3List * (1 - disc),
      sourceIds: ['awsS3', 'spend2022'],
    },
    {
      category: 'cdn',
      label: `CloudFront, ${w.cdnTBPerMonth} TB/month`,
      monthly: tiered(w.cdnTBPerMonth * 1000, AWS.cloudFrontTiers),
      sourceIds: ['awsCloudFront'],
    },
    {
      category: 'egress',
      label: `Data transfer out, ${w.egressTBPerMonth} TB/month`,
      monthly: tiered(w.egressTBPerMonth * 1000, AWS.egressTiers),
      sourceIds: ['awsS3'],
    },
    {
      category: 'misc',
      label: 'Load balancers, NAT, monitoring, DNS (unitemized remainder of the 2022 bill)',
      monthly: w.miscMonthly,
      sourceIds: ['spend2022', 'assumption'],
    },
  ];
}

function priceGcp(plan: Plan, w: Workload, opts: CloudOptions): LineItem[] {
  const disc = opts.storageDiscount ?? 0;
  const sud = plan === 'onDemand' ? 1 - GCP.sustainedUseDiscount : 1;
  const burst = (opts.burstVcpuHoursPerMonth ?? 0) * GCP.computePerVcpuHour.onDemand; // bursts too short for SUD
  const replicas = w.dbInstances - w.dbHaPrimaries;
  const copiesPerCluster = 2 + replicas / w.dbHaPrimaries; // HA pair + read replicas each hold the data
  const toGiB = GCP.GiB_PER_GB;
  const cdnGiB = w.cdnTBPerMonth * 1000 * toGiB;
  return [
    {
      category: 'compute',
      label: `${fmt(w.computeVcpu)} vCPU on Compute Engine n2-standard${plan === 'onDemand' ? ' (20% sustained-use discount)' : ''}${burst ? ' + on-demand burst' : ''}`,
      monthly: w.computeVcpu * GCP.computePerVcpuHour[plan] * H * sud + burst,
      sourceIds: ['gcpCompute', 'gcpCud'],
    },
    {
      category: 'blockStorage',
      label: `${fmt(w.blockStorageGB)} GB balanced persistent disk`,
      monthly: w.blockStorageGB * GCP.pdBalancedPerGBMonth,
      sourceIds: ['assumption'],
    },
    {
      category: 'kubernetes',
      label: `${w.k8sClusters} GKE Standard clusters`,
      monthly: w.k8sClusters * GCP.gkePerClusterHour * H,
      sourceIds: ['assumption'],
    },
    {
      category: 'database',
      label: `Cloud SQL MySQL: ${w.dbHaPrimaries} HA primaries + ${replicas} read replicas (16 vCPU / 128 GiB), storage on every copy`,
      monthly:
        (w.dbHaPrimaries * (16 * GCP.sqlHaVcpuHour[plan] + 128 * GCP.sqlHaMemGiBHour[plan]) +
          replicas * (16 * GCP.sqlVcpuHour[plan] + 128 * GCP.sqlMemGiBHour[plan])) *
          H +
        w.dbStorageGB * GCP.sqlStoragePerGBMonth * copiesPerCluster,
      sourceIds: ['gcpSql'],
    },
    {
      category: 'cache',
      label: `Memorystore for Redis Standard, ${fmt((w.cacheNodes * w.cacheGiBPerNode) / 2)} GiB provisioned (replica included)`,
      monthly: ((w.cacheNodes * w.cacheGiBPerNode) / 2) * GCP.redisStandardGiBHour[plan] * H,
      sourceIds: ['gcpRedis'],
    },
    {
      category: 'search',
      label: `Self-managed Elasticsearch: ${w.searchNodes} x n2-highmem-8 + ${fmt(w.searchStorageGB)} GB SSD PD (no managed OpenSearch on GCP)`,
      monthly: w.searchNodes * GCP.highmem8Hour[plan] * H * sud + w.searchStorageGB * GCP.pdSsdPerGBMonth,
      sourceIds: ['gcpHighmem', 'assumption'],
    },
    {
      category: 'objectStorage',
      label: `Cloud Storage Standard dual-region, ${fmt(w.objectStorageBilledGB / 1e6)} PB billed (all copies)${disc ? `, ${Math.round(disc * 100)}% negotiated discount` : ''}`,
      monthly:
        (w.objectStorageBilledGB * GCP.gcsPerGBMonthPerCopy + w.objectNewGBPerMonth * GCP.gcsReplicationPerGB) *
        (1 - disc),
      sourceIds: ['gcpStorage'],
    },
    {
      category: 'cdn',
      label: `Cloud CDN, ${w.cdnTBPerMonth} TB/month (+${Math.round(GCP.cdnMissRatio * 100)}% cache fill)`,
      monthly: tiered(cdnGiB, GCP.cdnTiersGiB) + cdnGiB * GCP.cdnMissRatio * GCP.cdnCacheFillPerGiB,
      sourceIds: ['gcpCdn'],
    },
    {
      category: 'egress',
      label: `Premium Tier internet egress, ${w.egressTBPerMonth} TB/month`,
      monthly: tiered(w.egressTBPerMonth * 1000 * toGiB, GCP.egressTiersGiB),
      sourceIds: ['gcpEgress'],
    },
    {
      category: 'misc',
      label: 'Load balancers, NAT, monitoring, DNS (same allowance as AWS)',
      monthly: w.miscMonthly,
      sourceIds: ['assumption'],
    },
  ];
}
