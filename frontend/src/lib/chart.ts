/** Colour tokens shared by the Recharts views — mirrors index.css @theme. */
export const chartColors = {
  mint: "#22d980",
  mintLight: "#46f096",
  grid: "#16202f",
  axis: "#5b6b82",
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
