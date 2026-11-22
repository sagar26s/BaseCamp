import type { Scenario } from '../model/tco';
import type { Plan, Provider } from '../model/types';
import { PRESETS } from '../presets';
import { money } from '../format';

interface Props {
  scenario: Scenario;
  onChange: (s: Scenario) => void;
  presetId: string | null;
  onPreset: (id: string) => void;
}

export function Controls({ scenario: s, onChange, presetId, onPreset }: Props) {
  const op = s.onPrem;
  const setOp = (patch: Partial<typeof op>) => onChange({ ...s, onPrem: { ...op, ...patch } });

  return (
    <aside className="controls" aria-label="Scenario controls">
      <fieldset>
        <legend>Start from a preset</legend>
        <div className="presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={p.id === presetId ? 'preset active' : 'preset'}
              aria-pressed={p.id === presetId}
              onClick={() => onPreset(p.id)}
              title={p.blurb}
            >
              {p.name}
            </button>
          ))}
        </div>
        {presetId && <p className="hint">{PRESETS.find((p) => p.id === presetId)?.blurb}</p>}
      </fieldset>

      <fieldset>
        <legend>Cloud side</legend>
        <label>
          Provider shown in headline
          <select value={s.provider} onChange={(e) => onChange({ ...s, provider: e.target.value as Provider })}>
            <option value="aws">AWS (what 37signals used)</option>
            <option value="gcp">Google Cloud</option>
          </select>
        </label>
        <label>
          How capacity is bought
          <select value={s.plan} onChange={(e) => onChange({ ...s, plan: e.target.value as Plan })}>
            <option value="onDemand">On-demand (list price)</option>
            <option value="commit1y">1-year commitment</option>
            <option value="commit3y">3-year commitment</option>
          </select>
        </label>
        <label>
          Negotiated storage discount: <strong>{Math.round((s.cloud.storageDiscount ?? 0) * 100)}%</strong>
          <input
            type="range"
            min={0}
            max={0.7}
            step={0.05}
            value={s.cloud.storageDiscount ?? 0}
            onChange={(e) => onChange({ ...s, cloud: { ...s.cloud, storageDiscount: Number(e.target.value) } })}
          />
          <span className="hint">37signals' 4-year S3 deal works out to about 55% off list. Applied to both clouds.</span>
        </label>
      </fieldset>

      <fieldset>
        <legend>What leaves the cloud</legend>
        <label className="radio">
          <input type="radio" checked={s.scope === 'full'} onChange={() => onChange({ ...s, scope: 'full' })} />
          Everything (servers + 8 PB of files)
        </label>
        <label className="radio">
          <input
            type="radio"
            checked={s.scope === 'computeOnly'}
            onChange={() => onChange({ ...s, scope: 'computeOnly' })}
          />
          Servers only (the 2023 exit; files stay in S3)
        </label>
      </fieldset>

      <fieldset>
        <legend>Owned hardware side</legend>
        <label>
          Hardware price: <strong>{money(op.computeHardwareCapex + (op.includeStorage && s.scope === 'full' ? op.storageHardwareCapex : 0))}</strong>
          <input
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={op.computeHardwareCapex / 700_000}
            onChange={(e) => {
              const k = Number(e.target.value);
              setOp({ computeHardwareCapex: 700_000 * k, storageHardwareCapex: 1_500_000 * k });
            }}
          />
          <span className="hint">1.0× = $700k Dell servers + $1.5M Pure Storage arrays.</span>
        </label>
        <label>
          Useful life: <strong>{op.hardwareLifeYears} years</strong>
          <input
            type="range"
            min={3}
            max={7}
            step={1}
            value={op.hardwareLifeYears}
            onChange={(e) => setOp({ hardwareLifeYears: Number(e.target.value) })}
          />
        </label>
        <label>
          Colo rent: <strong>{money(op.coloMonthly)}/month</strong>
          <input
            type="range"
            min={20_000}
            max={120_000}
            step={5_000}
            value={op.coloMonthly}
            onChange={(e) => setOp({ coloMonthly: Number(e.target.value) })}
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={op.coloIsSunk} onChange={(e) => setOp({ coloIsSunk: e.target.checked })} />
          Racks already paid for (sunk cost)
        </label>
        <label>
          Extra operations engineers: <strong>{op.extraOpsEngineers}</strong>
          <input
            type="range"
            min={0}
            max={6}
            step={1}
            value={op.extraOpsEngineers}
            onChange={(e) => setOp({ extraOpsEngineers: Number(e.target.value) })}
          />
          <span className="hint">{money(op.opsEngineerAnnualCost)}/year each, fully loaded. 37signals hired none.</span>
        </label>
        <label>
          One-time egress fee to leave: <strong>{money(op.migrationEgressCost)}</strong>
          <input
            type="range"
            min={0}
            max={600_000}
            step={50_000}
            value={op.migrationEgressCost}
            onChange={(e) => setOp({ migrationEgressCost: Number(e.target.value) })}
          />
          <span className="hint">AWS waived about $250k for 37signals.</span>
        </label>
      </fieldset>

      <fieldset>
        <legend>Horizon</legend>
        <div className="seg" role="group" aria-label="Horizon in years">
          {[3, 5, 7].map((y) => (
            <button
              key={y}
              type="button"
              aria-pressed={s.horizonMonths === y * 12}
              className={s.horizonMonths === y * 12 ? 'active' : ''}
              onClick={() => onChange({ ...s, horizonMonths: y * 12 })}
            >
              {y} years
            </button>
          ))}
        </div>
      </fieldset>
    </aside>
  );
}
