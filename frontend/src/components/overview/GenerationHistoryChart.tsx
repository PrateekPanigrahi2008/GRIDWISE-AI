import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TimeseriesPoint } from "../../lib/api";
import { chartColors, tooltipStyle } from "../../lib/chart";
import { formatTimestamp } from "../../lib/utils";

/** "02 Feb 00:00" — compact axis label, local interpretation of the ISO step. */
function axisLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getDate()).padStart(2, "0")} ${d.toLocaleDateString(
    "en-GB",
    { month: "short" },
  )} ${String(d.getHours()).padStart(2, "0")}:00`;
}

interface TooltipPayload {
  payload?: TimeseriesPoint;
}

function HistoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div style={tooltipStyle}>
      <div className="mb-1.5 font-mono text-[11px] text-muted">
        {formatTimestamp(point.timestamp)}
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span
          className="h-2 w-2 rounded-full"
          style={{ background: chartColors.mint }}
        />
        <span className="text-muted">Fleet generation</span>
        <span className="tabular ml-auto pl-4 font-semibold text-text">
          {point.pv_kw.toLocaleString("en-US", {
            maximumFractionDigits: 1,
          })}{" "}
          kW
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2 text-[11px] text-faint">
        <span>Simulated cloud cover</span>
        <span className="tabular ml-auto pl-4">
          {Math.round(point.cloud_cover_sim * 100)}%
        </span>
      </div>
    </div>
  );
}

interface GenerationHistoryChartProps {
  history: TimeseriesPoint[];
  /** Every Nth point gets an axis tick — keeps 192 points legible. */
  tickInterval?: number;
}

export function GenerationHistoryChart({
  history,
  tickInterval = 47,
}: GenerationHistoryChartProps) {
  if (history.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-faint">
        No generation history in this response.
      </div>
    );
  }

  return (
    <div className="h-72 w-full" role="img" aria-label="Simulated fleet solar generation, last 48 hours">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={history}
          margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="pvFill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={chartColors.mint}
                stopOpacity={0.28}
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
          <XAxis
            dataKey="timestamp"
            interval={tickInterval}
            tickFormatter={axisLabel}
            tick={{ fill: chartColors.axis, fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: chartColors.grid }}
            minTickGap={16}
          />
          <YAxis
            width={52}
            tick={{ fill: chartColors.axis, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => v.toLocaleString("en-US")}
          />
          <Tooltip
            content={<HistoryTooltip />}
            cursor={{ stroke: chartColors.border, strokeWidth: 1 }}
          />
          <Area
            type="monotone"
            dataKey="pv_kw"
            name="Fleet generation (kW)"
            stroke={chartColors.mint}
            strokeWidth={2}
            fill="url(#pvFill)"
            dot={false}
            activeDot={{
              r: 4,
              fill: chartColors.mintLight,
              stroke: chartColors.surface,
              strokeWidth: 2,
            }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
