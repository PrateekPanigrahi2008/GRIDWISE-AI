import { useState } from "react";
import type { FeederStat } from "../../lib/feederStats";
import { feederColor } from "../../lib/chart";
import { cn, riskStyles } from "../../lib/utils";

type SortKey =
  | "feeder"
  | "currentPvKw"
  | "capacityKw"
  | "currentUtilPct"
  | "peakPvKw"
  | "peakUtilPct"
  | "netKw"
  | "maxRampKwPerMin";

const COLUMNS: {
  key: SortKey;
  label: string;
  numeric: boolean;
  title: string;
}[] = [
  { key: "feeder", label: "Feeder", numeric: false, title: "Feeder identifier" },
  { key: "currentPvKw", label: "Generation", numeric: true, title: "PV at the latest simulated step" },
  { key: "capacityKw", label: "Installed", numeric: true, title: "Installed PV capacity on the feeder" },
  { key: "currentUtilPct", label: "Utilisation", numeric: true, title: "Generation ÷ installed capacity at the latest step" },
  { key: "peakPvKw", label: "24 h peak", numeric: true, title: "Highest PV in the 24-hour history window" },
  { key: "peakUtilPct", label: "Peak util.", numeric: true, title: "24-hour peak ÷ installed capacity" },
  { key: "netKw", label: "Net balance", numeric: true, title: "Load − generation at the latest step (negative = export)" },
  { key: "maxRampKwPerMin", label: "Max ramp", numeric: true, title: "Largest 15-minute PV change in the window, per minute" },
];

function cellValue(stat: FeederStat, key: SortKey): number | string {
  switch (key) {
    case "feeder":
      return stat.feeder;
    case "currentPvKw":
      return stat.currentPvKw;
    case "capacityKw":
      return stat.capacityKw ?? Number.NaN;
    case "currentUtilPct":
      return stat.currentUtilPct ?? Number.NaN;
    case "peakPvKw":
      return stat.peakPvKw;
    case "peakUtilPct":
      return stat.peakUtilPct ?? Number.NaN;
    case "netKw":
      return stat.netKw;
    case "maxRampKwPerMin":
      return stat.maxRampKwPerMin;
  }
}

function formatCell(stat: FeederStat, key: SortKey): string {
  const v = cellValue(stat, key);
  if (typeof v === "string") return v;
  if (!Number.isFinite(v)) return "—";
  switch (key) {
    case "currentUtilPct":
    case "peakUtilPct":
      return `${v.toFixed(1)}%`;
    case "maxRampKwPerMin":
      return v.toFixed(2);
    case "netKw":
      return `${v > 0 ? "+" : ""}${v.toLocaleString("en-US", {
        maximumFractionDigits: 1,
      })}`;
    default:
      return v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  }
}

const UNITS: Partial<Record<SortKey, string>> = {
  currentPvKw: "kW",
  capacityKw: "kW",
  peakPvKw: "kW",
  netKw: "kW",
  maxRampKwPerMin: "kW/min",
};

/**
 * Detailed per-feeder comparison. Rows are feeder stats joined from
 * /api/feeders + /api/overview capacity; sortable on every column.
 */
export function FeederComparisonTable({ stats }: { stats: FeederStat[] }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "feeder",
    dir: "asc",
  });

  if (stats.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-faint">
        No feeder rows in this response.
      </p>
    );
  }

  const sorted = [...stats].sort((a, b) => {
    const av = cellValue(a, sort.key);
    const bv = cellValue(b, sort.key);
    const aNaN = typeof av === "number" && !Number.isFinite(av);
    const bNaN = typeof bv === "number" && !Number.isFinite(bv);
    if (aNaN && bNaN) return 0;
    if (aNaN) return 1;
    if (bNaN) return -1;
    let cmp: number;
    if (typeof av === "string" || typeof bv === "string") {
      cmp = String(av).localeCompare(String(bv));
    } else {
      cmp = av - bv;
    }
    return sort.dir === "asc" ? cmp : -cmp;
  });

  const toggle = (key: SortKey) =>
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "feeder" ? "asc" : "desc" },
    );

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-soft text-[11px] uppercase tracking-[0.12em] text-faint">
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                scope="col"
                title={col.title}
                className={cn(
                  "px-4 py-3 font-medium",
                  col.numeric ? "text-right" : "text-left",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggle(col.key)}
                  className={cn(
                    "inline-flex items-center gap-1 uppercase tracking-[0.12em] transition-colors hover:text-text",
                    sort.key === col.key && "text-text",
                  )}
                >
                  {col.label}
                  <span
                    className={cn(
                      "text-[9px]",
                      sort.key === col.key ? "opacity-100" : "opacity-0",
                    )}
                    aria-hidden
                  >
                    {sort.dir === "asc" ? "▲" : "▼"}
                  </span>
                </button>
              </th>
            ))}
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Risk
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((stat) => (
            <tr
              key={stat.feeder}
              className="border-b border-line-soft/60 last:border-0 transition-colors hover:bg-ink-800/50"
            >
              <td className="px-4 py-3.5">
                <span className="inline-flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ background: feederColor(stat.feeder) }}
                  />
                  <span className="font-mono text-xs text-text">
                    {stat.feeder}
                  </span>
                </span>
                {stat.reverseFlow && (
                  <span className="mt-0.5 block text-[11px] text-amber-400">
                    reverse flow · export {stat.estExportKw.toFixed(1)} kW
                  </span>
                )}
                {stat.voltageFlagged && (
                  <span className="mt-0.5 block text-[11px] text-amber-400">
                    voltage screen flagged (illustrative)
                  </span>
                )}
              </td>
              {COLUMNS.slice(1).map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    "tabular px-4 py-3.5 text-right",
                    col.key === "currentUtilPct" || col.key === "peakUtilPct"
                      ? "text-text"
                      : "text-muted",
                  )}
                >
                  {formatCell(stat, col.key)}
                  {UNITS[col.key] !== undefined &&
                    Number.isFinite(cellValue(stat, col.key)) && (
                      <span className="ml-1 text-faint">{UNITS[col.key]}</span>
                    )}
                </td>
              ))}
              <td className="px-4 py-3.5 text-right">
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide",
                    riskStyles[stat.riskClass],
                  )}
                >
                  {stat.riskClass}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
