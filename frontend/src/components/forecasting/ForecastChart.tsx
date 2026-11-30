import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ForecastResponse } from "../../lib/api";
import { chartColors, tooltipStyle } from "../../lib/chart";
import { formatTimestamp } from "../../lib/utils";

interface Row {
  t: string;
  actual: number | null;
  forecast: number | null;
}

/** HH:MM, with the date shown on midnight ticks so the day boundary is unambiguous. */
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

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: Row }[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;

  const isForecast = row.forecast !== null;
  const value = isForecast ? row.forecast : row.actual;

  return (
    <div style={tooltipStyle}>
      <div className="mb-1.5 font-mono text-[11px] text-muted">
        {formatTimestamp(row.t)}
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span
          className="h-2 w-2 rounded-full"
          style={{ background: isForecast ? chartColors.sky : chartColors.mint }}
        />
        <span className="text-muted">{isForecast ? "Forecast" : "Actual"}</span>
        <span className="tabular ml-auto pl-4 font-semibold text-text">
          {(value ?? 0).toLocaleString("en-US", { maximumFractionDigits: 1 })} kW
        </span>
      </div>
    </div>
  );
}

export function ForecastChart({
  history,
  forecast,
}: {
  history: ForecastResponse["history"];
  forecast: ForecastResponse["forecast"];
}) {
  const rows: Row[] = [
    ...history.map((p) => ({ t: p.timestamp, actual: p.pv_kw, forecast: null })),
    ...forecast.map((p) => ({
      t: p.timestamp,
      actual: null,
      forecast: p.prediction_kw,
    })),
  ].sort((a, b) => new Date(a.t).getTime() - new Date(b.t).getTime());

  if (rows.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-faint">
        No history or forecast points in this response.
      </div>
    );
  }

  const lastActual = history.length ? history[history.length - 1].timestamp : null;
  const fStart = forecast.length ? forecast[0].timestamp : null;
  const fEnd = forecast.length
    ? forecast[forecast.length - 1].timestamp
    : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
        <span className="inline-flex items-center gap-2 text-muted">
          <span
            className="h-2.5 w-2.5 rounded-sm"
            style={{ background: chartColors.mint }}
          />
          Actual generation · simulated
        </span>
        <span className="inline-flex items-center gap-2 text-muted">
          <span
            className="h-0.5 w-5 rounded-sm"
            style={{ background: chartColors.sky }}
          />
          90-minute forecast
        </span>
      </div>

      <div
        className="h-72 w-full sm:h-96 lg:h-[420px]"
        role="img"
        aria-label="Simulated actual generation for the last 24 hours followed by the 90-minute forecast"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={rows}
            margin={{ top: 12, right: 16, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id="fcActualFill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={chartColors.mint}
                  stopOpacity={0.26}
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

            {fStart && fEnd && (
              <ReferenceArea
                x1={fStart}
                x2={fEnd}
                fill={chartColors.sky}
                fillOpacity={0.07}
                stroke="none"
              />
            )}
            {lastActual && (
              <ReferenceLine
                x={lastActual}
                stroke={chartColors.border}
                strokeDasharray="4 4"
                label={{
                  value: "now",
                  position: "insideTopRight",
                  fill: chartColors.axis,
                  fontSize: 10,
                }}
              />
            )}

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
              name="Actual (kW)"
              stroke={chartColors.mint}
              strokeWidth={2}
              fill="url(#fcActualFill)"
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
              dataKey="forecast"
              name="Forecast (kW)"
              stroke={chartColors.sky}
              strokeWidth={2}
              strokeDasharray="5 4"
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
    </div>
  );
}
