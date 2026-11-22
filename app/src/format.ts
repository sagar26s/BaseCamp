export function money(n: number, digits = 1): string {
  const sign = n < 0 ? '−' : '';
  const a = Math.abs(n);
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(digits)}M`;
  if (a >= 1e3) return `${sign}$${(a / 1e3).toFixed(a >= 1e5 ? 0 : digits)}k`;
  return `${sign}$${a.toFixed(0)}`;
}

export function moneyFull(n: number): string {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

export function pct(n: number, digits = 1): string {
  return `${n > 0 ? '+' : ''}${n.toFixed(digits)}%`;
}

/** Axis ticks: whole numbers where possible, one decimal when the tick needs it ($2.5M, not $3M). */
export function axisMoney(n: number): string {
  const a = Math.abs(n);
  const unit = a >= 1e6 ? 1e6 : a >= 1e3 ? 1e3 : 1;
  const digits = (a / unit) % 1 === 0 ? 0 : 1;
  return money(n, digits);
}
