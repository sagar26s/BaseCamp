import { money, moneyFull, pct } from '../format';
import { SOURCES, source } from '../model/sources';
import type { ValidationRow } from '../model/tco';
import { CATEGORY_LABEL, type CloudResult } from '../model/types';

function SourceLinks({ ids }: { ids: string[] }) {
  return (
    <>
      {ids.map((id, i) => {
        const s = source(id);
        return (
          <span key={id}>
            {i > 0 && ', '}
            <a href={s.url} target={s.url.startsWith('#') ? undefined : '_blank'} rel="noreferrer" title={s.title}>
              [{Object.keys(SOURCES).indexOf(s.id) + 1}]
            </a>
          </span>
        );
      })}
    </>
  );
}

export function ValidationTable({ rows }: { rows: ValidationRow[] }) {
  const passed = rows.filter((r) => r.pass).length;
  return (
    <section className="card" id="validation" aria-labelledby="validation-title">
      <header className="card-head">
        <div>
          <h3 id="validation-title">Does the model match what 37signals published?</h3>
          <p className="takeaway">
            {passed} of {rows.length} published figures are reproduced, each within ±10% or inside the bound the source states. These checks
            also run as automated tests on every commit.
          </p>
        </div>
      </header>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Published claim</th>
              <th className="num">Published</th>
              <th className="num">Model</th>
              <th className="num">Difference</th>
              <th>Check</th>
              <th>How the model gets there</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isMonths = r.claim.includes('months');
              return (
                <tr key={r.claim}>
                  <td>{r.claim}</td>
                  <td className="num">{isMonths ? `≤ ${r.published}` : money(r.published, 2)}</td>
                  <td className="num">{isMonths ? r.model.toFixed(1) : money(r.model, 2)}</td>
                  <td className="num">{r.mode === 'approx' ? pct(r.errorPct) : r.mode === 'atLeast' ? 'above bound' : 'below bound'}</td>
                  <td>
                    <span className={r.pass ? 'badge ok' : 'badge bad'}>
                      <span aria-hidden>{r.pass ? '✓' : '✕'}</span> {r.pass ? 'Matches' : 'Off'}
                    </span>
                  </td>
                  <td className="muted">{r.note}</td>
                  <td>
                    <SourceLinks ids={[r.sourceId]} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function BomTable({ aws, gcp }: { aws: CloudResult; gcp: CloudResult }) {
  return (
    <section className="card" id="bom" aria-labelledby="bom-title">
      <header className="card-head">
        <div>
          <h3 id="bom-title">Bill of materials: the same workload on both clouds</h3>
          <p className="takeaway">
            Each line is what you enter in the AWS Pricing Calculator or the Google Cloud Pricing Calculator. The step-by-step entry sheets
            are in the repository under <code>docs/calculator-entry-sheets.md</code>.
          </p>
        </div>
      </header>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Line</th>
              <th>AWS (us-east-1)</th>
              <th className="num">AWS / month</th>
              <th>Google Cloud (us-central1)</th>
              <th className="num">GCP / month</th>
            </tr>
          </thead>
          <tbody>
            {aws.lines.map((a, i) => {
              const g = gcp.lines[i];
              return (
                <tr key={a.category}>
                  <td>
                    <strong>{CATEGORY_LABEL[a.category]}</strong>
                  </td>
                  <td>
                    {a.label} <SourceLinks ids={a.sourceIds} />
                  </td>
                  <td className="num">{moneyFull(a.monthly)}</td>
                  <td>
                    {g.label} <SourceLinks ids={g.sourceIds} />
                  </td>
                  <td className="num">{moneyFull(g.monthly)}</td>
                </tr>
              );
            })}
            <tr className="total">
              <td>Total</td>
              <td />
              <td className="num">{moneyFull(aws.monthly)}</td>
              <td />
              <td className="num">{moneyFull(gcp.monthly)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

const TIMELINE: { when: string; what: string; src: string }[] = [
  { when: '2010', what: 'Basecamp moves into colocation in Chicago with ServerCentral (later Deft, now Summit).', src: 'datacenter' },
  { when: '2020', what: 'HEY launches cloud-native on AWS: EKS, Aurora RDS, ElastiCache, OpenSearch.', src: 'managedServices' },
  { when: 'Oct 2022', what: '"Why we\'re leaving the cloud" — stable load means paying for elasticity they do not use.', src: 'dhhLeaving' },
  { when: 'Jan 2023', what: '2022 cloud bill published: $3,201,564, of which $907,838 is S3.', src: 'spend2022' },
  { when: 'Feb 2023', what: '$600k of Dell servers ordered; $7M saved over five years projected. Kubernetes dropped for Kamal.', src: 'save7m' },
  { when: 'Apr 2023', what: 'Twenty Dell R7625 servers arrive in Chicago and Ashburn.', src: 'hardwareArrived' },
  { when: 'Jun 2023', what: 'Seven apps, including HEY, are out of AWS compute.', src: 'tenMillion' },
  { when: 'Sep 2023', what: 'Cloud spend without S3 down 60%; $1M/year already saved.', src: 'saved1m' },
  { when: 'Oct 2024', what: 'Bill down from $3.2M to $1.3M (all S3). Hardware recouped in 2023; >$10M over five years projected.', src: 'tenMillion' },
  { when: 'Mar 2025', what: '18 PB of Pure Storage racked across two data centers to replace S3.', src: 's3FiveGrand' },
  { when: 'Mid 2025', what: 'Data moved off S3 (AWS waived ~$250k egress); the AWS account is closed.', src: 'registerS3' },
];

export function Timeline() {
  return (
    <section className="card" id="timeline" aria-labelledby="timeline-title">
      <header className="card-head">
        <div>
          <h3 id="timeline-title">The case in eleven steps</h3>
        </div>
      </header>
      <ol className="timeline">
        {TIMELINE.map((t) => (
          <li key={t.when + t.what}>
            <span className="when">{t.when}</span>
            <span>
              {t.what} <SourceLinks ids={[t.src]} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesList() {
  return (
    <ol className="sources">
      {Object.values(SOURCES).map((s) => (
        <li key={s.id}>
          {s.url.startsWith('#') ? (
            s.title
          ) : (
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.title}
            </a>
          )}{' '}
          <span className="muted">
            ({s.kind}, accessed {s.accessed})
          </span>
        </li>
      ))}
    </ol>
  );
}

export { moneyFull };
