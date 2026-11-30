// Cost comparison for one lab run: what this run cost on S3, what the same data costs per month
// on S3 vs on owned storage, and a projection to a bigger data set using the measured copy speed.
// Prices: AWS us-east-1 list prices, the same price book as app/src/model/prices.ts
// (other regions are a few percent higher). No dependencies.

export const PRICES = {
  region: 'us-east-1',
  s3StandardPerGBMonth: [
    { upTo: 50_000, price: 0.023 },
    { upTo: 500_000, price: 0.022 },
    { upTo: Infinity, price: 0.021 },
  ],
  putCopyPostListPer1000: 0.005,
  getPer1000: 0.0004,
  // Data transfer out to the internet, per GB. The first 100 GB each month are free (all services combined).
  egressPerGB: [
    { upTo: 100, price: 0 },
    { upTo: 10_000, price: 0.09 },
    { upTo: 50_000, price: 0.085 },
    { upTo: 150_000, price: 0.07 },
    { upTo: Infinity, price: 0.05 },
  ],
  source: 'AWS us-east-1 list prices (S3 Standard storage, PUT/LIST and GET requests, data transfer out), as in app/src/model/prices.ts',
};

/** Price a quantity against tiers [{upTo, price}] (marginal tiers, like AWS bills). */
export function tiered(qty, tiers) {
  let cost = 0;
  let prev = 0;
  for (const t of tiers) {
    if (qty <= prev) break;
    cost += (Math.min(qty, t.upTo) - prev) * t.price;
    prev = t.upTo;
  }
  return cost;
}

const r4 = (x) => +x.toFixed(4);
const r2 = (x) => +x.toFixed(2);

/**
 * @param cfg        lab config (objects, benchN, benchSizeKB, ownedMonthlyUSD, ownedCostLabel, projectionTB)
 * @param seededBytes bytes uploaded as seed files
 * @param migration  report from migrate.mjs
 */
export function costComparison(cfg, seededBytes, migration) {
  const benchBytes = cfg.benchN * cfg.benchSizeKB * 1024;
  const listPages = Math.ceil(migration.objects / 1000) + 2; // migration inventory + preflight + "already used?" check

  // Requests this run sent to S3 (preflight: 1 PUT + 1 GET; DELETE requests are free).
  const putRequests = cfg.objects + cfg.benchN + 1 + listPages; // seed + benchmark uploads + preflight + LIST
  const getRequests = cfg.benchN + migration.objects + 1; // benchmark downloads + migration reads + preflight
  const requestsUSD = (putRequests / 1000) * PRICES.putCopyPostListPer1000 + (getRequests / 1000) * PRICES.getPer1000;

  // Bytes that left S3: the migration read every object once, and the benchmark downloaded its files.
  const bytesOut = migration.bytes + benchBytes;
  const gbOut = bytesOut / 1e9;
  const egressPaidRate = PRICES.egressPerGB[1].price;
  const storedGB = migration.bytes / 1e9; // seed + benchmark files sit in S3 until cleanup
  const storagePerDay = (tiered(storedGB, PRICES.s3StandardPerGBMonth) / 730) * 24;

  const ownedMonthly = cfg.ownedMonthlyUSD ?? 0;
  const s3Monthly = tiered(storedGB, PRICES.s3StandardPerGBMonth);

  const projTB = cfg.projectionTB ?? 10;
  const projGB = projTB * 1000;
  const mbps = migration.throughputMBps || 0;

  return {
    priceBook: {
      region: PRICES.region,
      s3StandardPerGBMonth: PRICES.s3StandardPerGBMonth[0].price,
      putPer1000: PRICES.putCopyPostListPer1000,
      getPer1000: PRICES.getPer1000,
      egressPerGB: egressPaidRate,
      egressFreeGBPerMonth: PRICES.egressPerGB[0].upTo,
      source: PRICES.source,
    },
    thisRun: {
      putRequests,
      getRequests,
      requestsUSD: r4(requestsUSD),
      bytesReadOutOfS3: bytesOut,
      egressUSDIfFreeAllowanceUsedUp: r4(gbOut * egressPaidRate),
      egressUSDWithFreeAllowance: r4(tiered(gbOut, PRICES.egressPerGB)),
      storageUSDPerDayKept: r4(storagePerDay),
      worstCaseTotalUSD: r4(requestsUSD + gbOut * egressPaidRate + storagePerDay),
      note: 'Worst case assumes the monthly 100 GB free transfer is already used and the files stay one day before cleanup. Run from an EC2 VM in the bucket\'s region, the transfer out is free.',
    },
    monthlyAtLabScale: {
      dataGB: r4(storedGB),
      s3StorageUSD: r4(s3Monthly),
      ownedUSD: r2(ownedMonthly),
      ownedCostBasis: cfg.ownedCostLabel || 'own laptop: hardware already paid for, electricity ignored',
      note: 'At lab scale S3 is almost free and any VM costs more. The lab measures the procedure and latency; the money argument appears at scale (see projection and the main calculator).',
    },
    projection: {
      dataTB: projTB,
      s3StoragePerMonthUSD: r2(tiered(projGB, PRICES.s3StandardPerGBMonth)),
      s3StoragePerYearUSD: r2(tiered(projGB, PRICES.s3StandardPerGBMonth) * 12),
      oneTimeExitEgressUSD: r2(tiered(projGB, PRICES.egressPerGB)),
      copyHoursAtMeasuredThroughput: mbps ? r2((projGB * 1000) / mbps / 3600) : null,
      note: `Scales this run's measured copy speed (${mbps} MB/s, one machine, one stream pool) to ${projTB} TB. 37signals moved petabytes this way; AWS waived about $250k of exit egress for them (app/src/model/workload.ts).`,
    },
  };
}
