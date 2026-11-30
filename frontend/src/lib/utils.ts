/** Small className joiner (no dependency needed). */
export function cn(
  ...parts: (string | false | null | undefined)[]
): string {
  return parts.filter(Boolean).join(" ");
}

/** Format a kW value with sensible precision. */
export function formatKw(value: number, digits = 0): string {
  return `${value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} kW`;
}

/** ISO timestamp -> "03 Feb 2026, 23:45" (local interpretation). */
export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** ISO timestamp -> "23:45" */
export function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type RiskClass = "LOW" | "MODERATE" | "HIGH";

/** Risk -> token colour classes for badges. */
export const riskStyles: Record<RiskClass, string> = {
  LOW: "border-mint-500/30 bg-mint-500/10 text-mint-300",
  MODERATE: "border-amber-400/30 bg-amber-400/10 text-amber-400",
  HIGH: "border-rose-400/30 bg-rose-400/10 text-rose-400",
};
