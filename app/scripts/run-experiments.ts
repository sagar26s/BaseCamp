/**
 * Runs every experiment in the report and writes the results to ../results/.
 *   npm run experiments
 * Output: results/*.json (machine-readable) and results/RESULTS.md (tables quoted in the report).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { priceCloud } from '../src/model/cloud';
import { onPremMonthly } from '../src/model/onprem';
import { compare, DEFAULT_SCENARIO, onPremInScope, sensitivity, spikyLoadCurve, validate, type Scenario } from '../src/model/tco';
import type { Plan, Provider } from '../src/model/types';
import { CATEGORY_LABEL } from '../src/model/types';
import { WORKLOAD_2022 } from '../src/model/workload';
import { PRESETS } from '../src/presets';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../../results');
mkdirSync(out, { recursive: true });

const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const M = (n: number) => `${n < 0 ? '−' : ''}$${(Math.abs(n) / 1e6).toFixed(2)}M`;
const table = (head: string[], rows: (string | number)[][]) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const providers: Provider[] = ['aws', 'gcp'];
const plans: Plan[] = ['onDemand', 'commit1y', 'commit3y'];
const planName: Record<Plan, string> = { onDemand: 'On-demand', commit1y: '1-yr commit', commit3y: '3-yr commit' };
const md: string[] = [];
const json: Record<string, unknown> = {};

md.push('# Experiment results', '', `Generated ${new Date().toISOString().slice(0, 10)} by \`app/scripts/run-experiments.ts\`. Regenerate with \`npm run experiments\`.`, '');

// E1 — the same workload priced on both clouds, every plan, list price (no private discount)
md.push('## E1. 37signals 2022 workload on AWS and GCP, list prices', '');
const e1 = providers.flatMap((p) => plans.map((plan) => ({ provider: p, plan, ...priceCloud(p, plan, WORKLOAD_2022) })));
json.e1 = e1.map((r) => ({ provider: r.provider, plan: r.plan, monthly: r.monthly, annual: r.annual, lines: r.lines }));
md.push(
  table(
    ['Line', ...e1.map((r) => `${r.provider.toUpperCase()} ${planName[r.plan]}`)],
    [
      ...e1[0].lines.map((l, i) => [CATEGORY_LABEL[l.category], ...e1.map((r) => usd(r.lines[i].monthly))]),
      ['**Total / month**', ...e1.map((r) => `**${usd(r.monthly)}**`)],
      ['**Total / year**', ...e1.map((r) => `**${usd(r.annual)}**`)],
    ],
  ),
  '',
);

// E2 — 5-year TCO, every provider x plan, against owned hardware (37signals assumptions), both scopes
md.push('## E2. Five-year TCO: cloud vs owned hardware in colo', '', 'Owned side: $700k servers + $1.5M storage, 5-year life, $60k/month colo, no extra staff, $3k/month CDN, $100k/year contingency. Cloud side at list prices (no negotiated storage discount).', '');
const e2: Record<string, unknown>[] = [];
for (const scope of ['full', 'computeOnly'] as const) {
  for (const provider of providers)
    for (const plan of plans) {
      const c = compare({ ...DEFAULT_SCENARIO, provider, plan, scope, cloud: { storageDiscount: 0 } });
      e2.push({ scope, provider, plan, cloud5y: c.horizonCloud, owned5y: c.horizonOnPrem, savings5y: c.horizonSavings, breakEvenMonth: c.breakEvenMonth });
    }
}
json.e2 = e2;
md.push(
  table(
    ['Scope', 'Provider', 'Plan', 'Cloud, 5 yr', 'Owned, 5 yr', 'Saved by owning', 'Break-even month'],
    e2.map((r) => [
      r.scope === 'full' ? 'Everything' : 'Servers only',
      String(r.provider).toUpperCase(),
      planName[r.plan as Plan],
      M(r.cloud5y as number),
      M(r.owned5y as number),
      M(r.savings5y as number),
      String(r.breakEvenMonth ?? 'never'),
    ]),
  ),
  '',
);

// E3 — presets
md.push('## E3. Scenario presets', '');
const e3 = PRESETS.map((p) => {
  const aws = compare({ ...p.scenario, provider: 'aws' });
  const gcp = compare({ ...p.scenario, provider: 'gcp' });
  const om = onPremMonthly(onPremInScope(p.scenario.onPrem, p.scenario.scope));
  return { preset: p.name, blurb: p.blurb, awsMonthly: aws.cloudMonthly, gcpMonthly: gcp.cloudMonthly, ownedMonthly: om.total, awsSavings5y: aws.horizonSavings, gcpSavings5y: gcp.horizonSavings, awsBreakEven: aws.breakEvenMonth, gcpBreakEven: gcp.breakEvenMonth };
});
json.e3 = e3;
md.push(
  table(
    ['Preset', 'AWS / month', 'GCP / month', 'Owned / month', 'Saved vs AWS, 5 yr', 'Saved vs GCP, 5 yr', 'Break-even (AWS / GCP)'],
    e3.map((r) => [r.preset, usd(r.awsMonthly), usd(r.gcpMonthly), usd(r.ownedMonthly), M(r.awsSavings5y), M(r.gcpSavings5y), `${r.awsBreakEven ?? 'never'} / ${r.gcpBreakEven ?? 'never'}`]),
  ),
  '',
  ...e3.map((r) => `- **${r.preset}:** ${r.blurb}`),
  '',
);

// E4 — sensitivity around "as it happened"
md.push('## E4. Sensitivity (one assumption at a time, around "37signals, as it happened", AWS)', '');
const e4 = sensitivity(DEFAULT_SCENARIO);
json.e4 = e4;
md.push(
  table(
    ['Assumption', 'Setting A', '5-yr savings', 'Setting B', '5-yr savings', 'Swing'],
    e4.map((b) => [b.name, b.lowLabel, M(b.low), b.highLabel, M(b.high), M(Math.abs(b.high - b.low))]),
  ),
  '',
  `Base case savings: ${M(e4[0].base)}.`,
  '',
);

// E5 — spiky load: where does the cloud win?
md.push('## E5. Spiky traffic: peak-to-average ratio at which renting beats owning', '', 'Cloud: baseline on 1-yr commitment, peak bought on demand. Owned: app servers sized for the peak. List prices.', '');
const shares = [0.01, 0.05, 0.1, 0.2];
const e5: Record<string, unknown>[] = [];
for (const scope of ['computeOnly', 'full'] as const)
  for (const share of shares) {
    const base: Scenario = { ...DEFAULT_SCENARIO, scope, cloud: { storageDiscount: 0 } };
    const curve = spikyLoadCurve(base, share, [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20]);
    const flip = curve.find((p) => p.savings < 0);
    e5.push({ scope, peakHourShare: share, flipAtPeakRatio: flip?.peakToAverage ?? null, curve });
  }
json.e5 = e5;
md.push(
  table(
    ['Scope', 'Hours at peak', 'Cloud wins once peak ÷ average reaches'],
    e5.map((r) => [r.scope === 'full' ? 'Everything' : 'Servers only', `${Math.round((r.peakHourShare as number) * 100)}%`, r.flipAtPeakRatio ? `${r.flipAtPeakRatio}×` : 'not within 20×']),
  ),
  '',
);

// E6 — validation
md.push('## E6. Validation against published figures', '');
const e6 = validate();
json.e6 = e6;
md.push(
  table(
    ['Published claim', 'Published', 'Model', 'Difference', 'Pass'],
    e6.map((r) => [
      r.claim,
      r.claim.includes('months') ? `≤ ${r.published}` : usd(r.published),
      r.claim.includes('months') ? r.model.toFixed(1) : usd(r.model),
      r.mode === 'approx' ? `${r.errorPct >= 0 ? '+' : ''}${r.errorPct.toFixed(1)}%` : r.mode,
      r.pass ? 'yes' : 'NO',
    ]),
  ),
  '',
);

writeFileSync(resolve(out, 'results.json'), JSON.stringify(json, null, 2));
writeFileSync(resolve(out, 'RESULTS.md'), md.join('\n'));
console.log(md.join('\n'));
