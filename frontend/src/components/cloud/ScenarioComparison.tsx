import { Layers, RefreshCw } from "lucide-react";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { cn } from "../../lib/utils";

export interface ScenarioRow {
  /** 0..1, echoed from the request. */
  cover: number;
  pvSimKw: number;
  changeKw: number;
  changePct: number | null;
  rampKwPerMin: number;
}

interface ScenarioComparisonProps {
  rows: ScenarioRow[] | null;
  baselineKw: number | null;
  selectedCover: number | null;
  running: boolean;
  error: string | null;
  stale: boolean;
  onRun: () => void;
  disabled: boolean;
}

function name(cover: number): string {
  if (cover <= 0.001) return "Clear sky";
  if (cover >= 0.999) return "Overcast";
  return "Selected sky";
}

function kw(v: number, digits = 0): string {
  return `${v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} kW`;
}

export function ScenarioComparison({
  rows,
  baselineKw,
  selectedCover,
  running,
  error,
  stale,
  onRun,
  disabled,
}: ScenarioComparisonProps) {
  const maxKw = rows?.length
    ? Math.max(...rows.map((r) => Math.abs(r.pvSimKw)), 1)
    : 1;

  return (
    <Card
      title="Scenario comparison"
      subtitle="Three cloud-cover scenarios simulated against POST /api/cloud-simulate at the same moment. Each row is a real API response."
      action={
        <Button
          variant="secondary"
          size="sm"
          onClick={onRun}
          disabled={disabled || running}
          icon={<RefreshCw size={13} className={running ? "animate-spin" : ""} />}
        >
          {rows ? "Re-run" : "Compare"}
        </Button>
      }
    >
      {error && (
        <p className="mb-4 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-400">
          {error}
        </p>
      )}

      {stale && rows && (
        <p className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-400">
          These scenarios belong to an earlier simulation moment — re-run to
          refresh.
        </p>
      )}

      {!rows && running && (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-ink-750" />
          ))}
        </div>
      )}

      {!rows && !running && (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Layers size={18} className="text-faint" />
          <p className="max-w-sm text-xs leading-relaxed text-muted">
            Run three simulations at 0 %, the selected cloud cover and 100 % to
            compare generation, reduction and ramp side by side.
          </p>
        </div>
      )}

      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line-soft text-[10px] uppercase tracking-[0.14em] text-faint">
                <th scope="col" className="pb-2 pr-4 font-medium">
                  Scenario
                </th>
                <th scope="col" className="pb-2 pr-4 font-medium">
                  Cloud cover
                </th>
                <th scope="col" className="pb-2 pr-4 font-medium">
                  Generation
                </th>
                <th scope="col" className="pb-2 pr-4 text-right font-medium">
                  vs baseline
                </th>
                <th scope="col" className="pb-2 text-right font-medium">
                  Ramp
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const selected =
                  selectedCover !== null &&
                  Math.abs(r.cover - selectedCover) < 1e-9;
                return (
                  <tr
                    key={r.cover}
                    className={cn(
                      "border-b border-line-soft/70 last:border-0",
                      selected && "bg-mint-500/[0.04]",
                    )}
                  >
                    <td className="py-2.5 pr-4">
                      <span
                        className={cn(
                          "text-xs",
                          selected ? "font-semibold text-mint-300" : "text-text",
                        )}
                      >
                        {name(r.cover)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs tabular text-muted">
                      {Math.round(r.cover * 100)} %
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        <span className="w-16 shrink-0 text-right text-xs tabular text-text">
                          {kw(r.pvSimKw, 0)}
                        </span>
                        <span className="h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-ink-700">
                          <span
                            className={cn(
                              "block h-full rounded-full",
                              selected ? "bg-mint-400" : "bg-mint-600/60",
                            )}
                            style={{
                              width: `${Math.max(
                                2,
                                (Math.abs(r.pvSimKw) / maxKw) * 100,
                              )}%`,
                            }}
                          />
                        </span>
                      </div>
                    </td>
                    <td
                      className={cn(
                        "py-2.5 pr-4 text-right text-xs tabular",
                        r.changeKw < -0.5
                          ? "text-rose-400"
                          : r.changeKw > 0.5
                            ? "text-mint-300"
                            : "text-muted",
                      )}
                    >
                      {r.changeKw > 0 ? "+" : ""}
                      {kw(r.changeKw, 1)}
                      {r.changePct !== null && (
                        <span className="ml-1 text-faint">
                          ({r.changePct > 0 ? "+" : ""}
                          {r.changePct.toFixed(1)} %)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right text-xs tabular text-muted">
                      {r.rampKwPerMin > 0 ? "+" : ""}
                      {r.rampKwPerMin.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p className="mt-3 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-faint">
            {baselineKw !== null && (
              <>
                Baseline generation at this moment:{" "}
                <span className="tabular text-muted">{kw(baselineKw, 1)}</span>.{" "}
              </>
            )}
            Ramp assumes the cloud transition settles over 10 minutes (backend
            engineering assumption).
          </p>
        </div>
      )}
    </Card>
  );
}
