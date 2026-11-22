import { useState, type ReactNode } from 'react';

interface Props {
  id: string;
  title: string;
  takeaway: ReactNode;
  children: ReactNode;
  table: ReactNode;
  legend?: { label: string; color: string; dashed?: boolean }[];
}

/** A chart with a one-line takeaway, a legend, and a table view for anyone who can't read the colors. */
export function ChartCard({ id, title, takeaway, children, table, legend }: Props) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className="card" id={id} aria-labelledby={`${id}-title`}>
      <header className="card-head">
        <div>
          <h3 id={`${id}-title`}>{title}</h3>
          <p className="takeaway">{takeaway}</p>
        </div>
        <button type="button" className="link-btn" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
          {showTable ? 'Show chart' : 'Show table'}
        </button>
      </header>
      {legend && !showTable && (
        <ul className="legend" aria-label="Legend">
          {legend.map((l) => (
            <li key={l.label}>
              <span
                className="swatch"
                style={{ background: l.dashed ? 'transparent' : l.color, borderColor: l.color, borderStyle: l.dashed ? 'dashed' : 'solid' }}
                aria-hidden
              />
              {l.label}
            </li>
          ))}
        </ul>
      )}
      {showTable ? <div className="table-wrap">{table}</div> : <div className="chart">{children}</div>}
    </section>
  );
}
