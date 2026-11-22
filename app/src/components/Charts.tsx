import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { axisMoney, money, moneyFull } from '../format';
import type { OnPremMonthly } from '../model/onprem';
import type { Comparison, SensitivityBar, SpikyPoint } from '../model/tco';
import { CATEGORY_LABEL, type Category, type CloudResult } from '../model/types';
import type { Palette } from '../theme';
import { ChartCard } from './ChartCard';

const axisProps = (p: Palette) => ({
  stroke: p.grid,
  tick: { fill: p.axis, fontSize: 12 },
  tickLine: false,
  axisLine: { stroke: p.grid },
});

const tooltipStyle = (p: Palette) => ({
  contentStyle: {
    background: p.surface,
    border: `1px solid ${p.grid}`,
    borderRadius: 8,
    color: p.text,
    fontSize: 13,
  },
  labelStyle: { color: p.text, fontWeight: 600 },
  itemStyle: { color: p.text },
  cursor: { fill: p.grid, fillOpacity: 0.35 },
});

// ---------------------------------------------------------------------------
export function CloudLinesChart({ aws, gcp, p }: { aws: CloudResult; gcp: CloudResult; p: Palette }) {
  const cats = aws.lines.map((l) => l.category as Category);
  const data = cats.map((c) => ({
    name: CATEGORY_LABEL[c],
    AWS: aws.lines.find((l) => l.category === c)?.monthly ?? 0,
    GCP: gcp.lines.find((l) => l.category === c)?.monthly ?? 0,
  }));
  const biggest = [...data].sort((a, b) => b.AWS - a.AWS)[0];
  return (
    <ChartCard
      id="lines"
      title="Monthly cloud bill, line by line"
      takeaway={
        <>
          {biggest.name} is the largest line ({money(biggest.AWS)}/month on AWS). Totals: AWS {money(aws.monthly)}, GCP{' '}
          {money(gcp.monthly)} per month.
        </>
      }
      legend={[
        { label: 'AWS', color: p.aws },
        { label: 'Google Cloud', color: p.gcp },
      ]}
      table={
        <table>
          <thead>
            <tr>
              <th>Line</th>
              <th className="num">AWS / month</th>
              <th className="num">GCP / month</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.name}>
                <td>{d.name}</td>
                <td className="num">{moneyFull(d.AWS)}</td>
                <td className="num">{moneyFull(d.GCP)}</td>
              </tr>
            ))}
            <tr className="total">
              <td>Total</td>
              <td className="num">{moneyFull(aws.monthly)}</td>
              <td className="num">{moneyFull(gcp.monthly)}</td>
            </tr>
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={420}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid horizontal={false} stroke={p.grid} />
          <XAxis type="number" tickFormatter={axisMoney} {...axisProps(p)} />
          <YAxis type="category" dataKey="name" width={190} {...axisProps(p)} />
          <Tooltip formatter={(v) => moneyFull(Number(v))} {...tooltipStyle(p)} />
          <Bar dataKey="AWS" fill={p.aws} radius={[0, 4, 4, 0]} maxBarSize={14} />
          <Bar dataKey="GCP" fill={p.gcp} radius={[0, 4, 4, 0]} maxBarSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// ---------------------------------------------------------------------------
export function OwnedBreakdownChart({ m, p }: { m: OnPremMonthly; p: Palette }) {
  const data = [
    { name: 'Hardware (depreciation)', v: m.depreciation },
    { name: 'Colocation racks', v: m.colo },
    { name: 'Storage support contract', v: m.storageSupport },
    { name: 'Extra ops staff', v: m.staff },
    { name: 'Contingency reserve', v: m.contingency },
    { name: 'Third-party CDN', v: m.cdn },
  ];
  return (
    <ChartCard
      id="owned"
      title="Monthly cost of owning, line by line"
      takeaway={<>Owning costs {money(m.total)}/month on average, with hardware spread over its useful life.</>}
      table={
        <table>
          <thead>
            <tr>
              <th>Line</th>
              <th className="num">Per month</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.name}>
                <td>{d.name}</td>
                <td className="num">{moneyFull(d.v)}</td>
              </tr>
            ))}
            <tr className="total">
              <td>Total</td>
              <td className="num">{moneyFull(m.total)}</td>
            </tr>
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
          <CartesianGrid horizontal={false} stroke={p.grid} />
          <XAxis type="number" tickFormatter={axisMoney} {...axisProps(p)} />
          <YAxis type="category" dataKey="name" width={190} {...axisProps(p)} />
          <Tooltip formatter={(v) => [moneyFull(Number(v)), 'Per month']} {...tooltipStyle(p)} />
          <Bar dataKey="v" fill={p.owned} radius={[0, 4, 4, 0]} maxBarSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// ---------------------------------------------------------------------------
export function CumulativeChart({
  aws,
  gcp,
  owned,
  p,
}: {
  aws: Comparison;
  gcp: Comparison;
  owned: number[];
  p: Palette;
}) {
  const data = owned.map((o, i) => ({
    month: i + 1,
    AWS: aws.cloudCumulative[i],
    GCP: gcp.cloudCumulative[i],
    Owned: o,
  }));
  const be = aws.breakEvenMonth;
  return (
    <ChartCard
      id="cumulative"
      title="Cumulative spend, cash basis"
      takeaway={
        be ? (
          <>
            Owning costs more in month 1 because the hardware is paid upfront. It drops below AWS in month {be} and below
            GCP in month {gcp.breakEvenMonth ?? '—'}.
          </>
        ) : (
          <>With these settings, owning never catches up with the cloud inside the horizon.</>
        )
      }
      legend={[
        { label: 'AWS', color: p.aws },
        { label: 'Google Cloud', color: p.gcp },
        { label: 'Owned hardware in colo', color: p.owned },
      ]}
      table={
        <table>
          <thead>
            <tr>
              <th>End of year</th>
              <th className="num">AWS</th>
              <th className="num">GCP</th>
              <th className="num">Owned</th>
            </tr>
          </thead>
          <tbody>
            {data
              .filter((d) => d.month % 12 === 0)
              .map((d) => (
                <tr key={d.month}>
                  <td>Year {d.month / 12}</td>
                  <td className="num">{moneyFull(d.AWS)}</td>
                  <td className="num">{moneyFull(d.GCP)}</td>
                  <td className="num">{moneyFull(d.Owned)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={340}>
        <LineChart data={data} margin={{ top: 12, right: 24, left: 8, bottom: 8 }}>
          <CartesianGrid vertical={false} stroke={p.grid} />
          <XAxis
            dataKey="month"
            ticks={data.filter((d) => d.month % 12 === 0).map((d) => d.month)}
            tickFormatter={(m) => `Year ${m / 12}`}
            {...axisProps(p)}
          />
          <YAxis tickFormatter={axisMoney} width={64} {...axisProps(p)} />
          <Tooltip
            labelFormatter={(m) => `Month ${m}`}
            formatter={(v) => moneyFull(Number(v))}
            {...tooltipStyle(p)}
            cursor={{ stroke: p.axis, strokeDasharray: '3 3' }}
          />
          <Line type="monotone" dataKey="AWS" stroke={p.aws} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: p.surface }} />
          <Line type="monotone" dataKey="GCP" stroke={p.gcp} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: p.surface }} />
          <Line type="stepAfter" dataKey="Owned" stroke={p.owned} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: p.surface }} />
          {be && <ReferenceDot x={be} y={data[be - 1].Owned} r={5} fill={p.owned} stroke={p.surface} strokeWidth={2} />}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// ---------------------------------------------------------------------------
export function TornadoChart({ bars, p, horizonYears }: { bars: SensitivityBar[]; p: Palette; horizonYears: number }) {
  const base = bars[0]?.base ?? 0;
  const data = bars.map((b) => ({
    name: b.name,
    range: [Math.min(b.low, b.high), Math.max(b.low, b.high)] as [number, number],
    lowLabel: b.low <= b.high ? b.lowLabel : b.highLabel,
    highLabel: b.low <= b.high ? b.highLabel : b.lowLabel,
    min: Math.min(b.low, b.high),
    max: Math.max(b.low, b.high),
  }));
  const top = bars[0];
  return (
    <ChartCard
      id="sensitivity"
      title={`What moves the ${horizonYears}-year savings`}
      takeaway={
        <>
          Each bar swings one assumption and holds the rest. {top?.name} matters most: savings range from{' '}
          {money(Math.min(top.low, top.high))} to {money(Math.max(top.low, top.high))}. The line marks today's settings (
          {money(base)}).
        </>
      }
      table={
        <table>
          <thead>
            <tr>
              <th>Assumption</th>
              <th>Worst case for owning</th>
              <th className="num">Savings</th>
              <th>Best case for owning</th>
              <th className="num">Savings</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.name}>
                <td>{d.name}</td>
                <td>{d.lowLabel}</td>
                <td className="num">{moneyFull(d.min)}</td>
                <td>{d.highLabel}</td>
                <td className="num">{moneyFull(d.max)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={60 + bars.length * 44}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
          <CartesianGrid horizontal={false} stroke={p.grid} />
          <XAxis type="number" tickFormatter={axisMoney} domain={['auto', 'auto']} {...axisProps(p)} />
          <YAxis type="category" dataKey="name" width={190} {...axisProps(p)} />
          <Tooltip
            {...tooltipStyle(p)}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as (typeof data)[number];
              return (
                <div className="tip">
                  <strong>{d.name}</strong>
                  <div>
                    {d.lowLabel}: {moneyFull(d.min)}
                  </div>
                  <div>
                    {d.highLabel}: {moneyFull(d.max)}
                  </div>
                </div>
              );
            }}
          />
          <ReferenceLine x={base} stroke={p.axis} strokeDasharray="4 3" />
          {base < 0 || data.some((d) => d.min < 0) ? <ReferenceLine x={0} stroke={p.zero} /> : null}
          <Bar dataKey="range" fill={p.owned} radius={4} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// ---------------------------------------------------------------------------
export function SpikyChart({
  points,
  p,
  peakShare,
  onPeakShare,
  horizonYears,
}: {
  points: SpikyPoint[];
  p: Palette;
  peakShare: number;
  onPeakShare: (v: number) => void;
  horizonYears: number;
}) {
  const flip = points.find((pt) => pt.savings < 0);
  return (
    <ChartCard
      id="spiky"
      title="When does the cloud win? Spiky traffic"
      takeaway={
        flip ? (
          <>
            If peaks reach about {flip.peakToAverage}× average traffic for {Math.round(peakShare * 100)}% of the hours, renting
            beats owning: the cloud bills the peak by the hour, while owned servers must be bought for the peak.
          </>
        ) : (
          <>
            Even at 10× peaks for {Math.round(peakShare * 100)}% of the hours, owning stays cheaper with these settings. Try
            "Servers only" scope or a larger peak share.
          </>
        )
      }
      legend={[
        { label: 'Cloud (selected provider)', color: p.aws },
        { label: 'Owned, sized for the peak', color: p.owned },
      ]}
      table={
        <table>
          <thead>
            <tr>
              <th>Peak ÷ average</th>
              <th className="num">Cloud, {horizonYears} yr</th>
              <th className="num">Owned, {horizonYears} yr</th>
              <th className="num">Savings from owning</th>
            </tr>
          </thead>
          <tbody>
            {points.map((pt) => (
              <tr key={pt.peakToAverage}>
                <td>{pt.peakToAverage}×</td>
                <td className="num">{moneyFull(pt.cloudHorizon)}</td>
                <td className="num">{moneyFull(pt.onPremHorizon)}</td>
                <td className="num">{moneyFull(pt.savings)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <label className="inline-control">
        Share of hours at peak: <strong>{Math.round(peakShare * 100)}%</strong>
        <input type="range" min={0.01} max={0.3} step={0.01} value={peakShare} onChange={(e) => onPeakShare(Number(e.target.value))} />
      </label>
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={points} margin={{ top: 12, right: 24, left: 8, bottom: 8 }}>
          <CartesianGrid vertical={false} stroke={p.grid} />
          <XAxis dataKey="peakToAverage" type="number" domain={[1, 10]} ticks={[1, 2, 4, 6, 8, 10]} tickFormatter={(v) => `${v}×`} {...axisProps(p)} />
          <YAxis tickFormatter={axisMoney} width={64} {...axisProps(p)} />
          <Tooltip labelFormatter={(v) => `Peak ${v}× average`} formatter={(v) => moneyFull(Number(v))} {...tooltipStyle(p)} cursor={{ stroke: p.axis, strokeDasharray: '3 3' }} />
          <Line type="monotone" dataKey="cloudHorizon" name="Cloud" stroke={p.aws} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: p.surface, fill: p.aws }} />
          <Line type="monotone" dataKey="onPremHorizon" name="Owned" stroke={p.owned} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: p.surface, fill: p.owned }} />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
