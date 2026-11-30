/** Colour tokens shared by the Recharts views — mirrors index.css @theme. */
export const chartColors = {
  mint: "#22d980",
  mintLight: "#46f096",
  grid: "#16202f",
  axis: "#5b6b82",
  muted: "#8fa0b8",
  sky: "#52a9ff",
  surface: "#0b111b",
  border: "#2a3a52",
} as const;

/** Recharts tooltip surface, styled to match the .surface utility. */
export const tooltipStyle = {
  background: chartColors.surface,
  border: `1px solid ${chartColors.border}`,
  borderRadius: 10,
  padding: "8px 10px",
  boxShadow: "0 12px 32px -12px rgba(0,0,0,0.8)",
  fontSize: 12,
} as const;

/**
 * Categorical slots for per-feeder series (identity = feeder).
 * Validated 3-slot palette on the dark surface (#0b111b): all-pairs
 * CVD ΔE ≥ 9.3 (protan), normal-vision ΔE ≥ 17.5, contrast ≥ 3:1.
 * Assigned by fixed feeder order — never by rank or filter state.
 */
export const feederSeries = {
  "FDR-01": "#3d8bd6",
  "FDR-02": "#d98a19",
  "FDR-03": "#12a078",
} as const;

export function feederColor(feeder: string): string {
  return (
    feederSeries[feeder as keyof typeof feederSeries] ?? chartColors.mint
  );
}
