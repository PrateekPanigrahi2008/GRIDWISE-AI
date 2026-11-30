import type { FeederSnapshotRow } from "../../lib/api";
import { cn, riskStyles, type RiskClass } from "../../lib/utils";

function kw(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

/** Net balance is load − PV, so a positive value means the feeder is importing. */
function flowDirection(row: FeederSnapshotRow): {
  label: "Export" | "Import" | "Balanced";
  value: number;
} {
  if (row.reverse_flow) return { label: "Export", value: row.est_export_kw };
  if (Math.abs(row.net_kw) < 0.05) return { label: "Balanced", value: 0 };
  return { label: "Import", value: Math.abs(row.net_kw) };
}

const flowTone = {
  Export: "text-mint-300",
  Import: "text-sky-400",
  Balanced: "text-muted",
} as const;

export function FeederSnapshotTable({ rows }: { rows: FeederSnapshotRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-faint">
        No feeder snapshot in this response.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-soft text-[11px] uppercase tracking-[0.12em] text-faint">
            <th className="px-5 py-3 text-left font-medium">Feeder</th>
            <th className="px-5 py-3 text-right font-medium">Generation</th>
            <th className="px-5 py-3 text-right font-medium">Load</th>
            <th className="px-5 py-3 text-right font-medium">Export / import</th>
            <th className="px-5 py-3 text-right font-medium">Rating</th>
            <th className="px-5 py-3 text-right font-medium">Risk</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const flow = flowDirection(row);
            return (
              <tr
                key={row.feeder}
                className="border-b border-line-soft/60 last:border-0 transition-colors hover:bg-ink-800/50"
              >
                <td className="px-5 py-3.5 font-mono text-xs text-text">
                  {row.feeder}
                </td>
                <td className="tabular px-5 py-3.5 text-right text-text">
                  {kw(row.pv_kw)} <span className="text-faint">kW</span>
                </td>
                <td className="tabular px-5 py-3.5 text-right text-muted">
                  {kw(row.load_kw)} <span className="text-faint">kW</span>
                </td>
                <td className="tabular px-5 py-3.5 text-right">
                  <span className={cn("font-medium", flowTone[flow.label])}>
                    {flow.label}
                  </span>{" "}
                  <span className="text-text">{kw(flow.value)}</span>{" "}
                  <span className="text-faint">kW</span>
                  {row.reverse_flow && (
                    <div className="text-[11px] text-faint">
                      limit {kw(row.export_limit_kw)} kW
                    </div>
                  )}
                </td>
                <td className="tabular px-5 py-3.5 text-right text-muted">
                  {kw(row.rating_kw)} <span className="text-faint">kW</span>
                </td>
                <td className="px-5 py-3.5 text-right">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5",
                      "text-[11px] font-medium uppercase tracking-wide",
                      riskStyles[row.risk_class as RiskClass],
                    )}
                  >
                    {row.risk_class}
                  </span>
                  {row.voltage_screen_flagged && (
                    <div className="mt-1 text-[11px] text-amber-400">
                      voltage screen
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
