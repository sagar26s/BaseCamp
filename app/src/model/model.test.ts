import { describe, expect, it } from 'vitest';
import { priceCloud } from './cloud';
import { onPremCashFlows, onPremMonthly, ONPREM_37SIGNALS, ONPREM_DHH_FEB_2023 } from './onprem';
import { tiered, AWS } from './prices';
import { cloudVcpuTotal, compare, DEFAULT_SCENARIO, sensitivity, spikyLoadCurve, validate } from './tco';
import { PUBLISHED_2022, PUBLISHED_PLAN, WORKLOAD_2022 } from './workload';

describe('tiered pricing', () => {
  it('charges each band at its own rate', () => {
    // 600 TB of S3: 50 TB @ .023 + 450 TB @ .022 + 100 TB @ .021
    expect(tiered(600_000, AWS.s3Tiers)).toBeCloseTo(1150 + 9900 + 2100, 6);
  });
  it('is zero for zero usage and honours free bands', () => {
    expect(tiered(0, AWS.egressTiers)).toBe(0);
    expect(tiered(100, AWS.egressTiers)).toBe(0); // first 100 GB free
  });
});

describe('calibration against the published 2022 bill', () => {
  const rows = validate();
  it('every published figure is reproduced (±10% or the stated bound)', () => {
    for (const r of rows) expect(r.pass, `${r.claim}: model ${r.model} vs ${r.published}`).toBe(true);
  });
  it('total 2022 AWS bill within 1%', () => {
    const total = rows.find((r) => r.claim.startsWith('2022 AWS bill'))!;
    expect(Math.abs(total.errorPct)).toBeLessThan(1);
    expect(total.published).toBe(PUBLISHED_2022.total);
  });
});

describe("DHH's published math", () => {
  it('reproduces $840k/year after the exit ($600k/5 + $720k colo)', () => {
    expect(onPremMonthly(ONPREM_DHH_FEB_2023).total * 12).toBeCloseTo(PUBLISHED_PLAN.annualAfterExit, 0);
  });
  it('the 2022 footprint used about as many vCPUs as the hardware 37signals bought', () => {
    const v = cloudVcpuTotal(WORKLOAD_2022);
    expect(v).toBeGreaterThan(PUBLISHED_PLAN.capacity.vcpu * 0.9);
    expect(v).toBeLessThan(PUBLISHED_PLAN.capacity.vcpu * 1.1);
  });
});

describe('cloud pricing behaves sensibly', () => {
  for (const provider of ['aws', 'gcp'] as const) {
    it(`${provider}: longer commitments are cheaper`, () => {
      const od = priceCloud(provider, 'onDemand', WORKLOAD_2022).monthly;
      const y1 = priceCloud(provider, 'commit1y', WORKLOAD_2022).monthly;
      const y3 = priceCloud(provider, 'commit3y', WORKLOAD_2022).monthly;
      expect(y1).toBeLessThan(od);
      expect(y3).toBeLessThan(y1);
    });
    it(`${provider}: a storage discount only changes the storage line`, () => {
      const a = priceCloud(provider, 'commit1y', WORKLOAD_2022, { storageDiscount: 0 });
      const b = priceCloud(provider, 'commit1y', WORKLOAD_2022, { storageDiscount: 0.5 });
      const sa = a.lines.find((l) => l.category === 'objectStorage')!.monthly;
      const sb = b.lines.find((l) => l.category === 'objectStorage')!.monthly;
      expect(sb).toBeCloseTo(sa * 0.5, 6);
      expect(a.monthly - b.monthly).toBeCloseTo(sa - sb, 6);
    });
  }
});

describe('TCO comparison', () => {
  it('owning is cheaper than renting for the 37signals workload', () => {
    const c = compare(DEFAULT_SCENARIO);
    expect(c.horizonSavings).toBeGreaterThan(0);
    expect(c.breakEvenMonth).not.toBeNull();
    expect(c.breakEvenMonth!).toBeLessThanOrEqual(24);
  });
  it('cash view pays hardware upfront and again at end of life', () => {
    const flows = onPremCashFlows({ ...ONPREM_37SIGNALS, hardwareLifeYears: 3 }, 60);
    const capex = ONPREM_37SIGNALS.computeHardwareCapex + ONPREM_37SIGNALS.storageHardwareCapex;
    expect(flows[0] - flows[1]).toBeCloseTo(capex, 6);
    expect(flows[36] - flows[35]).toBeCloseTo(capex, 6);
  });
  it('hiring ops engineers reduces savings by exactly their cost', () => {
    const base = compare(DEFAULT_SCENARIO).horizonSavings;
    const two = compare({ ...DEFAULT_SCENARIO, onPrem: { ...ONPREM_37SIGNALS, extraOpsEngineers: 2 } }).horizonSavings;
    expect(base - two).toBeCloseTo(2 * ONPREM_37SIGNALS.opsEngineerAnnualCost * 5, 0);
  });
  it('sensitivity bars are sorted by impact', () => {
    const bars = sensitivity(DEFAULT_SCENARIO);
    const spans = bars.map((b) => Math.abs(b.high - b.low));
    expect([...spans].sort((a, b) => b - a)).toEqual(spans);
  });
});

describe('spiky load: when the cloud wins', () => {
  it('savings shrink as peaks grow and eventually flip for the compute-only exit', () => {
    const curve = spikyLoadCurve({ ...DEFAULT_SCENARIO, scope: 'computeOnly', cloud: { storageDiscount: 0 } }, 0.05);
    expect(curve[0].savings).toBeGreaterThan(0);
    expect(curve.at(-1)!.savings).toBeLessThan(0);
    for (let i = 2; i < curve.length; i++) expect(curve[i].savings).toBeLessThanOrEqual(curve[i - 1].savings);
  });
});

// Cross-check against the official AWS Pricing Calculator (docs/aws-calculator-results.md).
import official from '../../../results/aws-calculator-official.json';
describe('official AWS calculator cross-check', () => {
  it('model AWS 1-yr (list S3) total is within 5% of the calculator, and not above it', () => {
    const r = priceCloud('aws', 'commit1y', WORKLOAD_2022);
    const gap = (r.monthly - official.totalMonthly) / official.totalMonthly;
    expect(Math.abs(gap)).toBeLessThan(0.05);
    expect(r.monthly).toBeLessThanOrEqual(official.totalMonthly);
  });
});
