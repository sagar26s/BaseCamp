import { PUBLISHED_PLAN } from './workload';

/**
 * Owned hardware in rented colocation space ("colo"), the way 37signals runs today.
 * CapEx (hardware) is spread over its useful life; everything else is monthly OpEx.
 */
export interface OnPremParams {
  /** Dell servers replacing app, database, cache and search servers. */
  computeHardwareCapex: number;
  /** Include the storage exit (Pure Storage arrays replacing S3)? */
  includeStorage: boolean;
  storageHardwareCapex: number;
  storageSupportAnnual: number;
  hardwareLifeYears: number;
  /** Rack space + power + bandwidth across both data centers. */
  coloMonthly: number;
  /** Treat colo as already paid (sunk). 37signals' racks pre-dated the exit; DHH still counted them. */
  coloIsSunk: boolean;
  extraOpsEngineers: number;
  opsEngineerAnnualCost: number;
  /** Third-party CDN kept after leaving CloudFront. */
  cdnMonthly: number;
  /** DHH's reserve for unforeseen costs: $500k over five years. */
  contingencyAnnual: number;
  /** One-time egress fee to pull data out of the cloud (0 if the provider waives it). */
  migrationEgressCost: number;
}

export const ONPREM_37SIGNALS: OnPremParams = {
  computeHardwareCapex: PUBLISHED_PLAN.dellHardwareActual,
  includeStorage: true,
  storageHardwareCapex: PUBLISHED_PLAN.pureStorageHardware,
  storageSupportAnnual: PUBLISHED_PLAN.pureSupportFiveYears / 5,
  hardwareLifeYears: PUBLISHED_PLAN.hardwareLifeYears,
  coloMonthly: PUBLISHED_PLAN.coloMonthly,
  coloIsSunk: false,
  extraOpsEngineers: 0,
  opsEngineerAnnualCost: 150_000,
  cdnMonthly: 3_000,
  contingencyAnnual: PUBLISHED_PLAN.contingencyFiveYears / 5,
  migrationEgressCost: 0, // AWS waived ~$250k
};

/** Exactly the inputs DHH used in Feb 2023 for the compute exit (no S3, no CDN, no staff). */
export const ONPREM_DHH_FEB_2023: OnPremParams = {
  ...ONPREM_37SIGNALS,
  computeHardwareCapex: PUBLISHED_PLAN.dellHardwarePlanned,
  includeStorage: false,
  cdnMonthly: 0,
  contingencyAnnual: 0, // he subtracted the $500k reserve separately
};

export interface OnPremMonthly {
  depreciation: number;
  storageSupport: number;
  colo: number;
  staff: number;
  cdn: number;
  contingency: number;
  total: number;
}

/** Accounting view: the average monthly cost with hardware depreciated over its life. */
export function onPremMonthly(p: OnPremParams): OnPremMonthly {
  const capex = p.computeHardwareCapex + (p.includeStorage ? p.storageHardwareCapex : 0);
  const depreciation = capex / (p.hardwareLifeYears * 12);
  const storageSupport = p.includeStorage ? p.storageSupportAnnual / 12 : 0;
  const colo = p.coloIsSunk ? 0 : p.coloMonthly;
  const staff = (p.extraOpsEngineers * p.opsEngineerAnnualCost) / 12;
  const contingency = p.contingencyAnnual / 12;
  const total = depreciation + storageSupport + colo + staff + p.cdnMonthly + contingency;
  return { depreciation, storageSupport, colo, staff, cdn: p.cdnMonthly, contingency, total };
}

/**
 * Cash view, month by month: hardware is paid upfront in month 0 and bought again when it
 * reaches the end of its life inside the horizon.
 */
export function onPremCashFlows(p: OnPremParams, months: number): number[] {
  const m = onPremMonthly(p);
  const running = m.total - m.depreciation;
  const capex = p.computeHardwareCapex + (p.includeStorage ? p.storageHardwareCapex : 0);
  const lifeMonths = Math.round(p.hardwareLifeYears * 12);
  const flows: number[] = [];
  for (let i = 0; i < months; i++) {
    let f = running;
    if (i % lifeMonths === 0) f += capex;
    if (i === 0) f += p.migrationEgressCost;
    flows.push(f);
  }
  return flows;
}
