import type { FeederStat } from "../../lib/feederStats";
import { feederColor } from "../../lib/chart";

function pctLabel(v: number | null): string {
  return v === null ? "—" : `${v.toFixed(1)}%`;
}

function kwLabel(v: number | null): string {
  return v === null
    ? "—"
    : `${v.toLocaleString("en-US", { maximumFractionDigits: 1 })} kW`;
}

/**
 * Meter list: one row per feeder, bar = 24-hour peak utilisation of installed
 * capacity, tick = utilisation at the latest simulated step. Peak is the bar
 * because the latest step can sit outside daylight (a night step is 0 % and
 * would render every bar empty).
 */
export function UtilisationMeterList({ stats }: { stats: FeederStat[] }) {
  if (stats.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-faint">
        No feeders in this response.
      </p>
    );
  }

  const missingCapacity = stats.every((s) => s.capacityKw === null);

  if (missingCapacity) {
    return (
      <div className="rounded-lg border border-dashed border-line-strong bg-ink-900/60 px-3 py-6 text-center text-xs leading-relaxed text-faint">
        Installed capacity per feeder was not returned, so utilisation cannot be
        computed. GET /api/feeders carries no per-feeder capacity field, and
        GET /api/overview did not supply <code>capacity_by_feeder</code>.
      </div>
    );
  }

  return (
    <ul className="space-y-5">
      {stats.map((s) => {
        const colour = feederColor(s.feeder);
        const peak = s.peakUtilPct;
        const now = s.currentUtilPct;
        return (
          <li key={s.feeder}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="font-mono text-xs text-text">{s.feeder}</span>
              <span className="text-[11px] text-faint">
                {kwLabel(s.capacityKw)} installed
              </span>
            </div>

            <div className="relative mt-2 h-2 rounded-full bg-ink-750">
              <div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{
                  width: `${Math.max(0, Math.min(100, peak ?? 0))}%`,
                  background: colour,
                }}
              />
              {now !== null && (
                <span
                  className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-text"
                  style={{
                    left: `${Math.max(0, Math.min(100, now))}%`,
                    boxShadow: "0 0 0 2px var(--color-ink-850)",
                  }}
                  aria-hidden
                />
              )}
            </div>

            <div className="mt-1.5 flex items-baseline justify-between text-[11px]">
              <span className="text-muted">
                Peak {pctLabel(peak)}
                <span className="text-faint"> · {kwLabel(s.peakPvKw)}</span>
              </span>
              <span className="tabular text-faint">
                latest step {pctLabel(now)}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
