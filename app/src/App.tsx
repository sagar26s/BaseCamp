import { useMemo, useState } from 'react';
import { CloudLinesChart, CumulativeChart, OwnedBreakdownChart, SpikyChart, TornadoChart } from './components/Charts';
import { Controls } from './components/Controls';
import { BomTable, SourcesList, Timeline, ValidationTable } from './components/Tables';
import { money } from './format';
import { onPremCashFlows, onPremMonthly } from './model/onprem';
import { compare, onPremInScope, sensitivity, spikyLoadCurve, validate, type Scenario } from './model/tco';
import { PRESETS } from './presets';
import { usePalette } from './theme';

const PLAN_LABEL = { onDemand: 'on-demand', commit1y: '1-year commitment', commit3y: '3-year commitment' } as const;
const PROVIDER_LABEL = { aws: 'AWS', gcp: 'Google Cloud' } as const;

export default function App() {
  const [scenario, setScenario] = useState<Scenario>(PRESETS[0].scenario);
  const [presetId, setPresetId] = useState<string | null>(PRESETS[0].id);
  const [peakShare, setPeakShare] = useState(0.05);
  const p = usePalette();

  const change = (s: Scenario) => {
    setScenario(s);
    setPresetId(null);
  };
  const choosePreset = (id: string) => {
    const preset = PRESETS.find((x) => x.id === id)!;
    setScenario(structuredClone(preset.scenario));
    setPresetId(id);
  };

  const r = useMemo(() => {
    const aws = compare({ ...scenario, provider: 'aws' });
    const gcp = compare({ ...scenario, provider: 'gcp' });
    const head = scenario.provider === 'aws' ? aws : gcp;
    const op = onPremInScope(scenario.onPrem, scenario.scope);
    const owned = onPremCashFlows(op, scenario.horizonMonths).reduce<number[]>((acc, f) => {
      acc.push((acc.at(-1) ?? 0) + f);
      return acc;
    }, []);
    return {
      aws,
      gcp,
      head,
      ownedMonthly: onPremMonthly(op),
      owned,
      bars: sensitivity(scenario),
      spiky: spikyLoadCurve(scenario, peakShare),
    };
  }, [scenario, peakShare]);

  const validation = useMemo(() => validate(), []);
  const years = scenario.horizonMonths / 12;
  const savings = r.head.horizonSavings;
  const pctSaved = (savings / r.head.horizonCloud) * 100;

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="hero">
        <p className="eyebrow">IT457 Cloud Computing · Case study: Basecamp (37signals) · Cloud repatriation</p>
        <h1>What it costs to leave the cloud</h1>
        <p className="lede">
          In 2022, 37signals paid AWS $3.2M to run Basecamp and HEY. Then it bought its own servers. This calculator rebuilds that
          workload, prices it on AWS and Google Cloud, and compares both with owning the hardware in rented data-center racks.
        </p>
        <nav className="toc" aria-label="Sections">
          <a href="#results">Results</a>
          <a href="#lines">Line by line</a>
          <a href="#cumulative">Break-even</a>
          <a href="#sensitivity">Sensitivity</a>
          <a href="#spiky">When cloud wins</a>
          <a href="#validation">Validation</a>
          <a href="#bom">Bill of materials</a>
          <a href="#methodology">Method</a>
        </nav>
      </header>

      <div className="layout">
        <Controls scenario={scenario} onChange={change} presetId={presetId} onPreset={choosePreset} />

        <main id="main">
          <section id="results" className="kpis" aria-label="Headline results">
            <div className="kpi">
              <span className="kpi-label">
                {PROVIDER_LABEL[scenario.provider]}, {PLAN_LABEL[scenario.plan]}
              </span>
              <span className="kpi-value">{money(r.head.cloudMonthly)}</span>
              <span className="kpi-sub">per month · {money(r.head.horizonCloud)} over {years} years</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Owned hardware in colo</span>
              <span className="kpi-value">{money(r.head.onPremMonthly)}</span>
              <span className="kpi-sub">per month · {money(r.head.horizonOnPrem)} over {years} years</span>
            </div>
            <div className={savings >= 0 ? 'kpi good' : 'kpi bad'}>
              <span className="kpi-label">{savings >= 0 ? 'Saved by owning' : 'Extra cost of owning'}</span>
              <span className="kpi-value">{money(Math.abs(savings))}</span>
              <span className="kpi-sub">
                over {years} years · {Math.abs(pctSaved).toFixed(0)}% of the cloud bill
              </span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Break-even</span>
              <span className="kpi-value">{r.head.breakEvenMonth ? `Month ${r.head.breakEvenMonth}` : 'Never'}</span>
              <span className="kpi-sub">when cumulative owned spend drops below cloud</span>
            </div>
          </section>

          <CloudLinesChart aws={r.aws.cloud} gcp={r.gcp.cloud} p={p} />
          <OwnedBreakdownChart m={r.ownedMonthly} p={p} />
          <CumulativeChart aws={r.aws} gcp={r.gcp} owned={r.owned} p={p} />
          <TornadoChart bars={r.bars} p={p} horizonYears={years} />
          <SpikyChart
            points={r.spiky}
            p={{ ...p, aws: scenario.provider === 'aws' ? p.aws : p.gcp }}
            peakShare={peakShare}
            onPeakShare={setPeakShare}
            horizonYears={years}
          />
          <ValidationTable rows={validation} />
          <BomTable aws={r.aws.cloud} gcp={r.gcp.cloud} />
          <Timeline />

          <section className="card prose" id="methodology" aria-labelledby="method-title">
            <h3 id="method-title">Method</h3>
            <ol>
              <li>
                <strong>Reconstruct the workload.</strong> 37signals published its 2022 bill per service, not its instance counts. We chose
                quantities (2,400 app vCPU, 30 Aurora instances, 25 Redis nodes, 100 search nodes, 8 PB of files and so on) so that AWS
                1-year commitment prices reproduce each published line. Together they use about 3,900 vCPU, close to the 4,000 vCPU of
                hardware 37signals actually bought.
              </li>
              <li>
                <strong>Price it on two clouds.</strong> The same quantities are priced with AWS (us-east-1) and Google Cloud (us-central1)
                list prices, on demand and with 1- and 3-year commitments. GCP has no managed OpenSearch, so search runs on self-managed
                Elasticsearch VMs. These are the entries for the providers' own pricing calculators.
              </li>
              <li>
                <strong>Price owning.</strong> Hardware (CapEx) is spread evenly over its useful life; colo rent, support, staff, CDN and a
                contingency reserve are monthly OpEx. The cash view pays hardware upfront and again at end of life.
              </li>
              <li>
                <strong>Validate.</strong> The model must reproduce the published bill, DHH's $840k/year and roughly $7M projections, the S3
                exit's roughly $4M, and the combined "well over $10M". Those checks run as unit tests.
              </li>
              <li>
                <strong>Stress it.</strong> The sensitivity chart and the spiky-traffic chart show which assumptions would flip the answer.
              </li>
            </ol>
            <h4>Limits</h4>
            <ul>
              <li>
                List prices change, and large customers negotiate private rates. The negotiated-discount slider shows how much that matters.
              </li>
              <li>
                "No extra staff" is 37signals' claim, not an audited figure. It is the assumption critics question most, so it is a slider.
              </li>
              <li>
                The workload quantities are inferred from the bill, not disclosed. They are plausible, not exact.
              </li>
              <li>Taxes, cost of capital (NPV) and the engineering time spent on the migration itself are not modelled.</li>
            </ul>
            <h4>Sources</h4>
            <SourcesList />
          </section>
        </main>
      </div>

      <footer className="foot">
        <p>
          IT457 group project, DA-IICT. Open source on GitHub. Figures are estimates for teaching, not financial advice.
        </p>
      </footer>
    </>
  );
}
