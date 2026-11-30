import type { FeederStat } from "../../lib/feederStats";
import { feederColor } from "../../lib/chart";

/**
 * One measure per feeder — 24-hour maximum absolute PV ramp. Ranked largest
 * first; bars share a single baseline so lengths compare exactly.
 */
export function RampExposure({ stats }: { stats: FeederStat[] }) {
  const rows = [...stats].sort(
    (a, b) => b.maxRampKwPerMin - a.maxRampKwPerMin,
  );

  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-faint">
        No ramp history in this response.
      </p>
    );
  }

  const max = Math.max(...rows.map((r) => r.maxRampKwPerMin), 0.1);

  return (
    <div>
      <ul className="space-y-4">
        {rows.map((r) => (
          <li key={r.feeder}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="font-mono text-xs text-text">{r.feeder}</span>
              <span className="tabular text-xs text-muted">
                {r.maxRampKwPerMin.toFixed(2)}
                <span className="ml-1 text-faint">kW/min</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-ink-750">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(
                    (r.maxRampKwPerMin / max) * 100,
                    r.maxRampKwPerMin > 0 ? 2 : 0,
                  )}%`,
                  background: feederColor(r.feeder),
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-faint">
        Largest 15-minute PV change over the window, expressed per minute
        (ΔPV ÷ 15). This is a historical synthetic statistic, not a ramp-rate
        limit or a compliance finding.
      </p>
    </div>
  );
}
