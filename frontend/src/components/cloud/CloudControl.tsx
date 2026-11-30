import { useMemo } from "react";
import { Cloud, CloudSun, Cloudy, Play, Sun } from "lucide-react";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { cn } from "../../lib/utils";

/** Presentation bands for the slider — UI labels only, not backend values. */
function band(pct: number) {
  if (pct <= 5) {
    return { label: "Clear sky", Icon: Sun, tint: "text-sky-400", wash: 0.05 };
  }
  if (pct < 35) {
    return {
      label: "Mostly clear",
      Icon: CloudSun,
      tint: "text-sky-400",
      wash: 0.1,
    };
  }
  if (pct < 65) {
    return {
      label: "Partly cloudy",
      Icon: CloudSun,
      tint: "text-muted",
      wash: 0.16,
    };
  }
  if (pct < 90) {
    return { label: "Broken cloud", Icon: Cloud, tint: "text-muted", wash: 0.24 };
  }
  return { label: "Overcast", Icon: Cloudy, tint: "text-faint", wash: 0.32 };
}

const PRESETS = [
  { pct: 0, label: "Clear" },
  { pct: 25, label: "Light" },
  { pct: 50, label: "Partly" },
  { pct: 75, label: "Heavy" },
  { pct: 100, label: "Overcast" },
];

interface CloudControlProps {
  coverPct: number;
  onCoverChange: (pct: number) => void;
  moment: string | null;
  onMomentChange: (iso: string | null) => void;
  /** Dataset steps supplied by the backend on the first response. */
  moments: string[];
  appliedMomentLabel: string | null;
  running: boolean;
  dirty: boolean;
  onRun: () => void;
}

export function CloudControl({
  coverPct,
  onCoverChange,
  moment,
  onMomentChange,
  moments,
  appliedMomentLabel,
  running,
  dirty,
  onRun,
}: CloudControlProps) {
  const { label, Icon, tint, wash } = band(coverPct);

  const groups = useMemo(() => {
    const byDay = new Map<string, string[]>();
    for (const iso of moments) {
      const day = iso.slice(0, 10);
      const list = byDay.get(day) ?? [];
      list.push(iso);
      byDay.set(day, list);
    }
    return [...byDay.entries()];
  }, [moments]);

  return (
    <Card
      title="Sky control"
      subtitle="Drag cloud cover from clear to overcast. Each settled change re-runs POST /api/cloud-simulate against the backend."
      action={
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-[11px] font-medium",
            running ? "text-sky-400" : "text-faint",
          )}
          aria-live="polite"
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              running ? "animate-pulse bg-sky-400" : "bg-faint",
            )}
          />
          {running ? "Simulating…" : dirty ? "Change pending" : "In sync"}
        </span>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        {/* Readout */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-ink-900 p-5">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(120% 90% at 80% 0%, rgba(82,169,255,${wash}) 0%, rgba(82,169,255,0) 70%)`,
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.35]" />

          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-faint">
                Simulated cloud cover
              </span>
              <Icon size={18} className={tint} aria-hidden />
            </div>

            <div className="mt-3 flex items-end gap-1">
              <span className="tabular text-6xl font-semibold leading-none tracking-tighter text-text">
                {Math.round(coverPct)}
              </span>
              <span className="mb-1.5 text-xl font-medium text-muted">%</span>
            </div>

            <div className="mt-2 text-sm font-medium text-text">{label}</div>
            <p className="mt-3 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-faint">
              Sent as <span className="font-mono text-muted">cloud_cover:{" "}
              {(coverPct / 100).toFixed(2)}</span> — accepted range 0.00–1.00.
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col justify-center gap-5">
          <div>
            <label
              htmlFor="cloud-cover"
              className="mb-2 flex items-center justify-between text-xs text-muted"
            >
              <span>Cloud cover</span>
              <span className="tabular text-text">{Math.round(coverPct)} %</span>
            </label>
            <input
              id="cloud-cover"
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(coverPct)}
              onChange={(e) => onCoverChange(Number(e.target.value))}
              className="range-sky"
              aria-valuetext={`${Math.round(coverPct)} percent cloud cover`}
            />
            <div className="mt-2 flex justify-between text-[10px] uppercase tracking-wide text-faint">
              <span>0 % · clear</span>
              <span>50 %</span>
              <span>overcast · 100 %</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
              Presets
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((p) => {
                const active = Math.round(coverPct) === p.pct;
                return (
                  <button
                    key={p.pct}
                    type="button"
                    onClick={() => onCoverChange(p.pct)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs transition-colors",
                      active
                        ? "border-mint-500/50 bg-mint-500/10 text-mint-300"
                        : "border-line-strong bg-ink-900 text-muted hover:border-mint-500/40 hover:text-text",
                    )}
                    aria-pressed={active}
                  >
                    {p.label}
                    <span className="ml-1.5 tabular text-faint">{p.pct}%</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-line-soft pt-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <label
                htmlFor="sim-moment"
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-faint"
              >
                Simulation moment
              </label>
              <select
                id="sim-moment"
                value={moment ?? ""}
                onChange={(e) => onMomentChange(e.target.value || null)}
                className="h-9 w-full min-w-0 rounded-lg border border-line-strong bg-ink-900 px-2.5 text-xs text-text outline-none focus:border-mint-500/60 sm:w-[260px]"
              >
                <option value="">Peak-solar default (backend)</option>
                {groups.map(([day, steps]) => (
                  <optgroup key={day} label={dayLabel(day)}>
                    {steps.map((iso) => (
                      <option key={iso} value={iso}>
                        {iso.slice(11, 16)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-faint">
                {appliedMomentLabel
                  ? `Applied: ${appliedMomentLabel}`
                  : "15-minute dataset steps only — no arbitrary times."}
              </p>
            </div>

            <Button
              size="sm"
              onClick={onRun}
              disabled={running}
              icon={<Play size={13} />}
            >
              {running ? "Simulating…" : "Run simulation"}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function dayLabel(day: string): string {
  const d = new Date(`${day}T00:00:00`);
  if (Number.isNaN(d.getTime())) return day;
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}
