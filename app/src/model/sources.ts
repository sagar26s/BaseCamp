// Every number in the model points at one of these sources.
// "accessed" is the date we read the page; cloud list prices change, so re-check before quoting.

export interface Source {
  id: string;
  title: string;
  url: string;
  accessed: string;
  kind: 'primary' | 'pricing' | 'secondary';
}

export const SOURCES: Record<string, Source> = {
  dhhLeaving: {
    id: 'dhhLeaving',
    title: "DHH — Why we're leaving the cloud (Oct 2022)",
    url: 'https://world.hey.com/dhh/why-we-re-leaving-the-cloud-654b47e0',
    accessed: '2026-11-17',
    kind: 'primary',
  },
  spend2022: {
    id: 'spend2022',
    title: '37signals Dev — Our cloud spend in 2022',
    url: 'https://dev.37signals.com/our-cloud-spend-in-2022/',
    accessed: '2026-11-17',
    kind: 'primary',
  },
  save7m: {
    id: 'save7m',
    title: 'DHH — We stand to save $7m over five years from our cloud exit (Feb 2023)',
    url: 'https://world.hey.com/dhh/we-stand-to-save-7m-over-five-years-from-our-cloud-exit-53996caa',
    accessed: '2026-11-17',
    kind: 'primary',
  },
  hardwareArrived: {
    id: 'hardwareArrived',
    title: 'DHH — The hardware we need for our cloud exit has arrived (Apr 2023)',
    url: 'https://world.hey.com/dhh/the-hardware-we-need-for-our-cloud-exit-has-arrived-99d66966',
    accessed: '2026-11-17',
    kind: 'primary',
  },
  saved1m: {
    id: 'saved1m',
    title: 'DHH — Our cloud exit has already yielded $1m/year in savings (Sep 2023)',
    url: 'https://world.hey.com/dhh/our-cloud-exit-has-already-yielded-1m-year-in-savings-db358dea',
    accessed: '2026-11-17',
    kind: 'primary',
  },
  faq: {
    id: 'faq',
    title: 'DHH — The Big Cloud Exit FAQ (Dec 2023)',
    url: 'https://world.hey.com/dhh/the-big-cloud-exit-faq-20274010',
    accessed: '2026-11-17',
    kind: 'primary',
  },
  tenMillion: {
    id: 'tenMillion',
    title: 'DHH — Our cloud-exit savings will now top ten million over five years (Oct 2024)',
    url: 'https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-10-million-over-five-years-c7d9b5bd',
    accessed: '2026-11-17',
    kind: 'primary',
  },
  s3FiveGrand: {
    id: 's3FiveGrand',
    title: "DHH — It's five grand a day to miss our S3 exit (Mar 2025)",
    url: 'https://world.hey.com/dhh/it-s-five-grand-a-day-to-miss-our-s3-exit-b8293563',
    accessed: '2026-11-17',
    kind: 'primary',
  },
  managedServices: {
    id: 'managedServices',
    title: 'DHH — The price of managed cloud services',
    url: 'https://world.hey.com/dhh/the-price-of-managed-cloud-services-4f33d67e',
    accessed: '2026-11-18',
    kind: 'primary',
  },
  datacenter: {
    id: 'datacenter',
    title: '37signals Dev — 37signals datacenter overview',
    url: 'https://dev.37signals.com/37signals-datacenter-overview/',
    accessed: '2026-11-18',
    kind: 'primary',
  },
  deftCase: {
    id: 'deftCase',
    title: 'Deft — 37signals leaves the cloud for Deft’s data centers (case study PDF)',
    url: 'https://www.summithq.com/wp-content/uploads/2023/10/Deft-37-Signals-Cloud-Repatriation-Case-Study.pdf',
    accessed: '2026-11-18',
    kind: 'secondary',
  },
  networkWorld: {
    id: 'networkWorld',
    title: 'Network World — Cloud vs on-prem: SaaS vendor 37signals bails out of the public cloud',
    url: 'https://www.networkworld.com/article/3691629/cloud-vs-on-prem-saas-vendor-37-signals-bails-out-of-the-public-cloud.html',
    accessed: '2026-11-17',
    kind: 'secondary',
  },
  registerS3: {
    id: 'registerS3',
    title: 'The Register — 37signals is completing its on-prem move, deleting its AWS account (May 2025)',
    url: 'https://www.theregister.com/2025/05/09/37signals_cloud_repatriation_storage_savings',
    accessed: '2026-11-17',
    kind: 'secondary',
  },
  // ---- AWS pricing (us-east-1) ----
  awsEc2: {
    id: 'awsEc2',
    title: 'm6i.xlarge / m6i.4xlarge on-demand and Savings Plan rates, us-east-1 (Holori, mirrors AWS Price List)',
    url: 'https://calculator.holori.com/aws/ec2/m6i.4xlarge',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  awsEbs: {
    id: 'awsEbs',
    title: 'Amazon EBS pricing (gp3 $0.08/GB-month example)',
    url: 'https://aws.amazon.com/ebs/pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  awsEks: {
    id: 'awsEks',
    title: 'Amazon EKS pricing ($0.10 per cluster-hour, standard support)',
    url: 'https://aws.amazon.com/eks/pricing/',
    accessed: '2026-11-18',
    kind: 'pricing',
  },
  awsAurora: {
    id: 'awsAurora',
    title: 'Amazon Aurora db.r6g.4xlarge on-demand / reserved, us-east-1 (Holori, Bytebase)',
    url: 'https://www.bytebase.com/dbcost/aurora/instance/db.r6g.4xlarge/',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  awsAuroraStorage: {
    id: 'awsAuroraStorage',
    title: 'Amazon Aurora pricing — Standard storage $0.10/GB-month plus per-million I/O',
    url: 'https://aws.amazon.com/rds/aurora/pricing/',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  awsElasticache: {
    id: 'awsElasticache',
    title: 'ElastiCache cache.r6g.2xlarge on-demand and reserved, us-east-1 (Holori)',
    url: 'https://calculator.holori.com/aws/elasticache/cache.r6g.2xlarge',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  awsOpenSearch: {
    id: 'awsOpenSearch',
    title: 'Amazon OpenSearch r6g.xlarge.search $0.335/h and gp3 $0.122/GB-month (CloudBurn, from AWS pricing page)',
    url: 'https://cloudburn.io/blog/amazon-opensearch-pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  awsS3: {
    id: 'awsS3',
    title: 'Amazon S3 Standard tiers and data-transfer-out tiers, us-east-1',
    url: 'https://upstash.com/blog/aws-s3-pricing-explained-2026',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  awsCloudFront: {
    id: 'awsCloudFront',
    title: 'Amazon CloudFront pay-as-you-go tiers, North America',
    url: 'https://egresscost.com/aws/cloudfront-pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  // ---- GCP pricing (us-central1) ----
  gcpCompute: {
    id: 'gcpCompute',
    title: 'Compute Engine n2-standard-4, us-central1: on-demand, 1-yr and 3-yr CUD',
    url: 'https://calculator.holori.com/gcp/vm/n2-standard-4/us-central1',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  gcpCud: {
    id: 'gcpCud',
    title: 'Compute Engine committed use discounts (37% 1-yr, 55% 3-yr general purpose)',
    url: 'https://cloud.google.com/compute/vm-instance-pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  gcpHighmem: {
    id: 'gcpHighmem',
    title: 'Compute Engine n2-highmem-8, us-central1 (Holori / DevZero)',
    url: 'https://calculator.holori.com/gcp/vm/n2-highmem-8/us-central1',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  gcpSql: {
    id: 'gcpSql',
    title: 'Cloud SQL for MySQL Enterprise pricing (vCPU, memory, HA, CUD)',
    url: 'https://cloud.google.com/sql/pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  gcpRedis: {
    id: 'gcpRedis',
    title: 'Memorystore for Redis pricing (Standard tier M5, CUD)',
    url: 'https://cloud.google.com/memorystore/docs/redis/pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  gcpStorage: {
    id: 'gcpStorage',
    title: 'Cloud Storage pricing (Standard dual-region $0.022/GB per region SKU; replication)',
    url: 'https://cloud.google.com/storage/pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  gcpEgress: {
    id: 'gcpEgress',
    title: 'Google Cloud Premium Tier internet egress, North America ($0.12 / $0.11 / $0.08 per GiB)',
    url: 'https://cloud.google.com/vpc/network-pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  gcpCdn: {
    id: 'gcpCdn',
    title: 'Cloud CDN pricing (cache egress $0.08 / $0.055 / $0.03 / $0.02 per GiB; fill $0.01)',
    url: 'https://cloud.google.com/cdn/pricing',
    accessed: '2026-11-23',
    kind: 'pricing',
  },
  assumption: {
    id: 'assumption',
    title: 'Team assumption — see Methodology; change it in the controls to test sensitivity',
    url: '#methodology',
    accessed: '2026-11-23',
    kind: 'secondary',
  },
};

export const source = (id: keyof typeof SOURCES | string): Source =>
  SOURCES[id] ?? SOURCES.assumption;
