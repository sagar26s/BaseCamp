import { priceCloud, type CloudOptions } from './cloud';
import { onPremCashFlows, onPremMonthly, ONPREM_37SIGNALS, ONPREM_DHH_FEB_2023, type OnPremParams } from './onprem';
import { AWS, GCP, HOURS_PER_MONTH } from './prices';
import type { CloudResult, Plan, Provider, Workload } from './types';
import { PUBLISHED_2022, PUBLISHED_PLAN, S3_PRIVATE_DISCOUNT_2022, WORKLOAD_2022 } from './workload';

/**
 * 'full'        — everything: servers, managed services and the 8 PB of files.
 * 'computeOnly' — the 2023 exit: everything except object storage (S3 stayed until 2025).
 */
export type Scope = 'full' | 'computeOnly';

export interface Scenario {
  provider: Provider;
  plan: Plan;
  scope: Scope;
  workload: Workload;
  cloud: CloudOptions;
  onPrem: OnPremParams;
  horizonMonths: number;
}

export const DEFAULT_SCENARIO: Scenario = {
  provider: 'aws',
  plan: 'commit1y',
  scope: 'full',
  workload: WORKLOAD_2022,
  cloud: { storageDiscount: S3_PRIVATE_DISCOUNT_2022 },
  onPrem: ONPREM_37SIGNALS,
  horizonMonths: 60,
};

export function cloudMonthlyInScope(r: CloudResult, scope: Scope): number {
  return r.lines
    .filter((l) => scope === 'full' || l.category !== 'objectStorage')
    .reduce((s, l) => s + l.monthly, 0);
}

export function onPremInScope(p: OnPremParams, scope: Scope): OnPremParams {
  return scope === 'full' ? p : { ...p, includeStorage: false };
}

export interface Comparison {
  cloud: CloudResult;
  cloudMonthly: number;
  onPremMonthly: number;
  /** Cumulative spend at the end of each month (cash view: hardware paid upfront). */
  cloudCumulative: number[];
  onPremCumulative: number[];
  /** First month (1-based) in which cumulative on-prem spend is at or below cloud. null = never. */
  breakEvenMonth: number | null;
  /** Horizon totals, accounting view (hardware depreciated over its life). */
  horizonCloud: number;
  horizonOnPrem: number;
  horizonSavings: number;
  /** Horizon totals, cash view. */
  horizonOnPremCash: number;
  horizonSavingsCash: number;
}

export function compare(s: Scenario): Comparison {
  const cloud = priceCloud(s.provider, s.plan, s.workload, s.cloud);
  const cloudMonthly = cloudMonthlyInScope(cloud, s.scope);
  const op = onPremInScope(s.onPrem, s.scope);
  const opMonthly = onPremMonthly(op).total;
  const flows = onPremCashFlows(op, s.horizonMonths);

  const cloudCumulative: number[] = [];
  const onPremCumulative: number[] = [];
  let c = 0;
  let o = 0;
  let breakEvenMonth: number | null = null;
  for (let i = 0; i < s.horizonMonths; i++) {
    c += cloudMonthly;
    o += flows[i];
    cloudCumulative.push(c);
    onPremCumulative.push(o);
    if (breakEvenMonth === null && o <= c) breakEvenMonth = i + 1;
  }
  const horizonCloud = cloudMonthly * s.horizonMonths;
  const horizonOnPrem = opMonthly * s.horizonMonths;
  return {
    cloud,
    cloudMonthly,
    onPremMonthly: opMonthly,
    cloudCumulative,
    onPremCumulative,
    breakEvenMonth,
    horizonCloud,
    horizonOnPrem,
    horizonSavings: horizonCloud - horizonOnPrem,
    horizonOnPremCash: o,
    horizonSavingsCash: c - o,
  };
}

// ---------------------------------------------------------------------------
// Sensitivity: swing one assumption at a time and watch horizon savings move.
// ---------------------------------------------------------------------------
export interface SensitivityBar {
  name: string;
  lowLabel: string;
  highLabel: string;
  low: number; // horizon savings with the "low" setting
  high: number;
  base: number;
}

export function sensitivity(base: Scenario): SensitivityBar[] {
  const b = compare(base).horizonSavings;
  const run = (patch: (s: Scenario) => Scenario) => compare(patch(structuredClone(base))).horizonSavings;
  const op = base.onPrem;
  const bars: SensitivityBar[] = [
    {
      name: 'Cloud purchase plan',
      lowLabel: '3-yr commit',
      highLabel: 'On-demand',
      low: run((s) => ({ ...s, plan: 'commit3y' })),
      high: run((s) => ({ ...s, plan: 'onDemand' })),
      base: b,
    },
    {
      name: 'Negotiated storage discount',
      lowLabel: '0% (list)',
      highLabel: '55% (37signals)',
      low: run((s) => ({ ...s, cloud: { ...s.cloud, storageDiscount: 0 } })),
      high: run((s) => ({ ...s, cloud: { ...s.cloud, storageDiscount: 0.55 } })),
      base: b,
    },
    {
      name: 'Hardware price',
      lowLabel: '+50%',
      highLabel: '-50%',
      low: run((s) => ({
        ...s,
        onPrem: { ...op, computeHardwareCapex: op.computeHardwareCapex * 1.5, storageHardwareCapex: op.storageHardwareCapex * 1.5 },
      })),
      high: run((s) => ({
        ...s,
        onPrem: { ...op, computeHardwareCapex: op.computeHardwareCapex * 0.5, storageHardwareCapex: op.storageHardwareCapex * 0.5 },
      })),
      base: b,
    },
    {
      name: 'Colocation rent',
      lowLabel: '+50%',
      highLabel: 'Already paid (sunk)',
      low: run((s) => ({ ...s, onPrem: { ...op, coloMonthly: op.coloMonthly * 1.5 } })),
      high: run((s) => ({ ...s, onPrem: { ...op, coloIsSunk: true } })),
      base: b,
    },
    {
      name: 'Extra ops engineers hired',
      lowLabel: '+4 engineers',
      highLabel: 'None (37signals)',
      low: run((s) => ({ ...s, onPrem: { ...op, extraOpsEngineers: 4 } })),
      high: run((s) => ({ ...s, onPrem: { ...op, extraOpsEngineers: 0 } })),
      base: b,
    },
    {
      name: 'Hardware useful life',
      lowLabel: '3 years',
      highLabel: '7 years',
      low: run((s) => ({ ...s, onPrem: { ...op, hardwareLifeYears: 3 } })),
      high: run((s) => ({ ...s, onPrem: { ...op, hardwareLifeYears: 7 } })),
      base: b,
    },
    {
      name: 'Internet egress volume',
      lowLabel: '-50%',
      highLabel: '+50%',
      low: run((s) => ({ ...s, workload: { ...s.workload, egressTBPerMonth: s.workload.egressTBPerMonth * 0.5 } })),
      high: run((s) => ({ ...s, workload: { ...s.workload, egressTBPerMonth: s.workload.egressTBPerMonth * 1.5 } })),
      base: b,
    },
  ];
  return bars.sort((x, y) => Math.abs(y.high - y.low) - Math.abs(x.high - x.low));
}

// ---------------------------------------------------------------------------
// When does the cloud win? Spiky load.
// The cloud buys the baseline on commitment and rents the peak by the hour.
// Owned hardware must be sized for the peak.
// ---------------------------------------------------------------------------
export interface SpikyPoint {
  peakToAverage: number;
  cloudHorizon: number;
  onPremHorizon: number;
  savings: number;
}

/** Total cloud vCPU in the 2022 footprint (app + DB + cache + search) — matches the ~4,000 vCPU bought. */
export function cloudVcpuTotal(w: Workload): number {
  return w.computeVcpu + w.dbInstances * 16 + w.cacheNodes * 8 + w.searchNodes * 8;
}

export function spikyLoadCurve(
  base: Scenario,
  peakHourShare: number,
  ratios: number[] = [1, 1.5, 2, 3, 4, 5, 6, 8, 10],
): SpikyPoint[] {
  const w = base.workload;
  const totalVcpu = cloudVcpuTotal(w);
  return ratios.map((r) => {
    // Cloud: app servers burst on demand during the peak hours only.
    const burstVcpuHoursPerMonth = w.computeVcpu * (r - 1) * HOURS_PER_MONTH * peakHourShare;
    // Owned: buy enough app servers for the peak; other tiers unchanged.
    const hwFactor = (totalVcpu - w.computeVcpu + w.computeVcpu * r) / totalVcpu;
    const rackHeadroom = 1.3; // existing racks absorb up to +30% hardware before more racks are rented
    const s: Scenario = {
      ...base,
      cloud: { ...base.cloud, burstVcpuHoursPerMonth },
      onPrem: {
        ...base.onPrem,
        computeHardwareCapex: base.onPrem.computeHardwareCapex * hwFactor,
        coloMonthly: base.onPrem.coloMonthly * Math.max(1, hwFactor / rackHeadroom),
      },
    };
    const c = compare(s);
    return { peakToAverage: r, cloudHorizon: c.horizonCloud, onPremHorizon: c.horizonOnPrem, savings: c.horizonSavings };
  });
}

// ---------------------------------------------------------------------------
// Validation: does the model reproduce what 37signals published?
// ---------------------------------------------------------------------------
export interface ValidationRow {
  claim: string;
  published: number;
  model: number;
  errorPct: number;
  sourceId: string;
  note: string;
  /** approx: within ±10%. atLeast / atMost: the published figure is a bound ("well over", "within"). */
  mode: 'approx' | 'atLeast' | 'atMost';
  pass: boolean;
}

const row = (
  claim: string,
  published: number,
  model: number,
  sourceId: string,
  note: string,
  mode: ValidationRow['mode'] = 'approx',
): ValidationRow => {
  const errorPct = ((model - published) / published) * 100;
  const pass = mode === 'approx' ? Math.abs(errorPct) <= 10 : mode === 'atLeast' ? model >= published : model <= published;
  return { claim, published, model, errorPct, sourceId, note, mode, pass };
};

export function validate(): ValidationRow[] {
  const aws2022 = priceCloud('aws', 'commit1y', WORKLOAD_2022, { storageDiscount: S3_PRIVATE_DISCOUNT_2022 });
  const line = (cat: string) =>
    aws2022.lines.filter((l) => l.category === cat).reduce((s, l) => s + l.monthly, 0) * 12;

  const dhh = onPremMonthly(ONPREM_DHH_FEB_2023).total * 12;
  const dhhSavings5y = (PUBLISHED_2022.nonS3 - dhh) * 5 - PUBLISHED_PLAN.contingencyFiveYears;

  const s3Exit5y =
    PUBLISHED_PLAN.cloudBill2024 * 5 - PUBLISHED_PLAN.pureStorageHardware - PUBLISHED_PLAN.pureSupportFiveYears;

  const combined = compare({
    ...DEFAULT_SCENARIO,
    onPrem: { ...ONPREM_37SIGNALS, coloIsSunk: true },
  });

  const paybackMonths = (() => {
    const monthlySaving = (PUBLISHED_PLAN.annualSavings2024) / 12;
    return PUBLISHED_PLAN.dellHardwareActual / monthlySaving;
  })();

  return [
    row('2022 AWS bill, total', PUBLISHED_2022.total, aws2022.annual, 'spend2022', 'Calibrated workload at 1-yr commit rates + 55% S3 discount'),
    row('EC2 / EKS (compute)', PUBLISHED_2022.ec2Eks, line('compute') + line('blockStorage') + line('kubernetes'), 'spend2022', 'Compute + EBS + EKS'),
    row('RDS (Aurora MySQL)', PUBLISHED_2022.rds, line('database'), 'spend2022', ''),
    row('OpenSearch', PUBLISHED_2022.openSearch, line('search'), 'spend2022', ''),
    row('ElastiCache (Redis)', PUBLISHED_2022.elastiCache, line('cache'), 'spend2022', ''),
    row('S3', PUBLISHED_2022.s3, line('objectStorage'), 'spend2022', 'List price minus negotiated 4-year discount'),
    row('CloudFront', PUBLISHED_2022.cloudFront, line('cdn'), 'spend2022', ''),
    row("DHH's yearly cost after exit", PUBLISHED_PLAN.annualAfterExit, dhh, 'save7m', '$600k / 5 years + $720k colo'),
    row("DHH's 5-year compute-exit savings", PUBLISHED_PLAN.fiveYearSavingsClaim, dhhSavings5y, 'save7m', '($2.3M - $840k) x 5 - $500k reserve'),
    row('5-year S3-exit savings', PUBLISHED_PLAN.s3ExitFiveYearSavingsClaim, s3Exit5y, 'tenMillion', '$1.3M x 5 - $1.5M hardware - ~$0.95M support'),
    row('Combined 5-year savings ("well over $10M")', PUBLISHED_PLAN.combinedFiveYearClaim, combined.horizonSavings, 'tenMillion', 'Full scope, racks treated as already paid', 'atLeast'),
    row('Dell hardware payback (months)', 12, paybackMonths, 'tenMillion', '"entirely recouped during 2023" = within 12 months', 'atMost'),
  ];
}

/** Convenience for charts: one call per provider/plan for the comparison cards. */
export function quickTotals(s: Scenario) {
  return (['aws', 'gcp'] as Provider[]).map((provider) => ({ provider, ...compare({ ...s, provider }) }));
}

export { AWS, GCP };
