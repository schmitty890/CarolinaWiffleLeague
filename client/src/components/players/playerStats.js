// Shared formatters for player stat tables (Stats page, PlayerProfile,
// TeamDetail roster cards). Keeps display logic identical across surfaces.

export function avg(h, ab) {
  if (!ab) return '.000';
  return (h / ab).toFixed(3).replace(/^0/, '');
}

export function ip(outs) {
  return `${Math.floor(outs / 3)}.${outs % 3}`;
}

export function era(runs, outs) {
  if (!outs) return '—';
  return ((runs * 27) / outs).toFixed(2);
}

export function formatPct(pct) {
  return pct.toFixed(3).replace(/^0/, '');
}
