import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CloudSimulateResponse } from "../../lib/api";
import { chartColors, tooltipStyle } from "../../lib/chart";
import { formatClock, formatTimestamp } from "../../lib/utils";

interface Row {
  t: string;
  actual: number | null;
  baseline: number | null;
  cloud: number | null;
}

/** HH:MM, with the date shown on midnight ticks so the day boundary is clear. */
function axisLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (d.getHours() === 0 && d.getMinutes() === 0) {
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  }
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

const SERIES = [
  { key: "actual", label: "History · simulated", color: chartColors.mint },
  { key: "baseline", label: "Forecast · dataset sky", color: chartColors.muted },
  { key: "cloud", label: "Forecast · simulated sky", color: chartColors.sky },
] as const;

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: Row }[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;

  return (
    <div style={tooltipStyle}>
      <div className="mb-1.5 font-mono text-[11px] text-muted">
        {formatTimestamp(row.t)}
      </div>
      <div className="space-y-1">
        {SERIES.map((s) => {
          const value = row[s.key];
          if (value === null || value === undefined) return null;
          return (
            <div key={s.key} className="flex items-center gap-2 text-xs">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: s.color }}
              />
              <span className="text-muted">{s.label}</span>
              <span className="tabular ml-auto pl-4 font-semibold text-text">
                {value.toLocaleString("en-US", {
                  maximumFractionDigits: 1,
                })}{" "}
                kW
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CloudImpactChart({
  history,
  forecastTimestamps,
  baselineKw,
  cloudKw,
  moment,
}: {
  history: CloudSimulateResponse["history"];
  forecastTimestamps: string[];
  baselineKw: number[];
  cloudKw: number[];
  moment: string;
}) {
  const byTime = new Map<string, Row>();

  for (const p of history) {
    byTime.set(p.timestamp, {
      t: p.timestamp,
      actual: p.pv_kw,
      baseline: null,
      cloud: null,
    });
  }

  const n = Math.min(
    forecastTimestamps.length,
    baselineKw.length,
    cloudKw.length,
  );
  for (let i = 0; i < n; i += 1) {
    const t = forecastTimestamps[i];
    const existing = byTime.get(t);
    const baseline = Number.isFinite(baselineKw[i]) ? baselineKw[i] : null;
    const cloud = Number.isFinite(cloudKw[i]) ? cloudKw[i] : null;
    byTime.set(t, {
      t,
      actual: existing?.actual ?? null,
      baseline,
      cloud,
    });
  }

  const rows = [...byTime.values()].sort(
    (a, b) => new Date(a.t).getTime() - new Date(b.t).getTime(),
  );

  if (rows.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-faint">
        No series returned for this simulation moment.
      </div>
    );
  }

  const firstForecast = forecastTimestamps[0] ?? null;
  const lastForecast = forecastTimestamps[n - 1] ?? null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-2 text-muted">
            <span
              className="h-0.5 w-5 rounded-sm"
              style={{
                background: s.color,
                opacity: s.key === "actual" ? 1 : 0.9,
              }}
            />
            {s.label}
          </span>
        ))}
      </div>

      <div
        className="h-72 w-full sm:h-96 lg:h-[400px]"
        role="img"
        aria-label="Simulated generation history followed by the dataset-sky forecast and the cloud-adjusted forecast"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={rows}
            margin={{ top: 12, right: 16, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id="cloudActualFill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={chartColors.mint}
                  stopOpacity={0.22}
                />
                <stop
                  offset="100%"
                  stopColor={chartColors.mint}
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke={chartColors.grid}
            />

            <ReferenceLine
              x={moment}
              stroke={chartColors.border}
              strokeDasharray="4 4"
              label={{
                value: "simulation moment",
                position: "insideTopLeft",
                fill: chartColors.axis,
                fontSize: 10,
              }}
            />

            <XAxis
              dataKey="t"
              interval={11}
              tickFormatter={axisLabel}
              tick={{ fill: chartColors.axis, fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: chartColors.grid }}
              minTickGap={18}
            />
            <YAxis
              width={56}
              tick={{ fill: chartColors.axis, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              domain={[0, "auto"]}
              tickFormatter={(v: number) => v.toLocaleString("en-US")}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ stroke: chartColors.border, strokeWidth: 1 }}
            />

            <Area
              type="monotone"
              dataKey="actual"
              name="History (kW)"
              stroke={chartColors.mint}
              strokeWidth={2}
              fill="url(#cloudActualFill)"
              dot={false}
              activeDot={{
                r: 4,
                fill: chartColors.mintLight,
                stroke: chartColors.surface,
                strokeWidth: 2,
              }}
              isAnimationActive={false}
            />

            <Line
              type="monotone"
              dataKey="baseline"
              name="Dataset-sky forecast (kW)"
              stroke={chartColors.muted}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />

            <Line
              type="monotone"
              dataKey="cloud"
              name="Cloud-adjusted forecast (kW)"
              stroke={chartColors.sky}
              strokeWidth={2}
              dot={{
                r: 2.5,
                fill: chartColors.sky,
                stroke: chartColors.surface,
                strokeWidth: 1.5,
              }}
              activeDot={{ r: 4 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-faint">
        <span>
          History ends at the simulation moment ({formatClock(moment)}).
        </span>
        {firstForecast && lastForecast && (
          <span>
            Forecast covers the next {n} steps, {formatClock(firstForecast)}–
            {formatClock(lastForecast)}.
          </span>
        )}
      </p>
    </div>
  );
}
