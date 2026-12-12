const PALETTE = [
  '#10b981', // emerald
  '#38bdf8', // sky
  '#f43f5e', // rose
  '#f59e0b', // amber
  '#a78bfa', // violet
  '#2dd4bf', // teal
  '#fb7185', // pink
  '#60a5fa', // blue
  '#eab308', // yellow
  '#34d399', // mint
  '#c084fc', // purple
  '#f97316', // orange
  '#22d3ee', // cyan
  '#e879f9', // fuchsia
  '#94a3b8', // slate
];

export function getStrategyColor(strategyId: string, allIds: readonly string[]): string {
  const index = Math.max(0, allIds.indexOf(strategyId));
  return PALETTE[index % PALETTE.length]!;
}
