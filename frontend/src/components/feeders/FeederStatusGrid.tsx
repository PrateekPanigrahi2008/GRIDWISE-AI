import { ArrowDownLeft, ArrowUpRight, Minus, ShieldAlert } from "lucide-react";
import type { FeederStat } from "../../lib/feederStats";
import { cn, riskStyles } from "../../lib/utils";

function kw(v: number, digits = 1): string {
  return v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function FlowBadge({ stat }: { stat: FeederStat }) {
  if (stat.reverseFlow) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
        <ArrowUpRight size={13} /> Exporting
      </span>
    );
  }
  if (Math.abs(stat.netKw) < 0.05) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
        <Minus size={13} /> Balanced
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400">
      <ArrowDownLeft size={13} /> Importing
    </span>
  );
}

/**
 * Status panel: one card per feeder with the screening indicators the API
 * returns (risk class, flow direction, voltage-screen flag, rating/limits).
 */
export function FeederStatusGrid({ stats }: { stats: FeederStat[] }) {
  if (stats.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-faint">
        No feeder status in this response.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {stats.map((stat) => (
        <div
          key={stat.feeder}
          className="rounded-xl border border-line bg-ink-900 p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-sm font-semibold text-text">
                {stat.feeder}
              </span>
              <div className="mt-1">
                <FlowBadge stat={stat} />
              </div>
            </div>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide",
                riskStyles[stat.riskClass],
              )}
            >
              {stat.riskClass}
            </span>
          </div>

          <dl className="mt-4 space-y-2 border-t border-line-soft pt-3 text-xs">
            <Row
              label="Generation (latest step)"
              value={`${kw(stat.currentPvKw)} kW`}
            />
            <Row
              label="Installed capacity"
              value={
                stat.capacityKw === null ? "—" : `${kw(stat.capacityKw)} kW`
              }
            />
            <Row
              label="Net balance"
              value={`${stat.netKw > 0 ? "+" : ""}${kw(stat.netKw)} kW`}
              hint="load − generation"
            />
            <Row
              label="Feeder rating"
              value={`${kw(stat.ratingKw)} kW`}
              hint="assumed"
            />
            <Row
              label="Export limit"
              value={`${kw(stat.exportLimitKw)} kW`}
              hint="assumed · 40% of rating"
            />
            <Row
              label="Max ramp (24 h)"
              value={`${stat.maxRampKwPerMin.toFixed(2)} kW/min`}
            />
          </dl>

          <div
            className={cn(
              "mt-3 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] leading-relaxed",
              stat.voltageFlagged
                ? "border-amber-400/30 bg-amber-400/[0.07] text-amber-400"
                : "border-line bg-ink-850/60 text-faint",
            )}
          >
            <ShieldAlert size={13} className="mt-0.5 shrink-0" />
            <span>
              {stat.voltageFlagged
                ? "Voltage-rise screen flagged (illustrative heuristic — not a statutory violation)."
                : "Voltage-rise screen clear (illustrative heuristic)."}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Row({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">
        {label}
        {hint && <span className="ml-1 text-[10px] text-faint">({hint})</span>}
      </dt>
      <dd className="tabular font-medium text-text">{value}</dd>
    </div>
  );
}
