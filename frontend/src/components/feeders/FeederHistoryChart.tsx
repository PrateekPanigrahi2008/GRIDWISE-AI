import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FeedersResponse } from "../../lib/api";
import { chartColors, feederColor, tooltipStyle } from "../../lib/chart";
import { formatTimestamp } from "../../lib/utils";

type FeederHistorySeries = FeedersResponse["history"][number];

interface Row {
  t: string;
  [feeder: string]: number | string;
}

/** HH:MM, with the date on midnight ticks so the day boundary is unambiguous. */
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

interface TooltipEntry {
  dataKey?: string | number;
  name?: string | number;
  color?: string;
  value?: number | string;
}

function HistoryTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
}) {
  if (!active || !payload?.length || label === undefined) return null;
  const rows = [...payload].sort(
    (a, b) => Number(b.value) - Number(a.value),
  );

  return (
    <div style={tooltipStyle}>
      <div className="mb-1.5 font-mono text-[11px] text-muted">
        {formatTimestamp(String(label))}
      </div>
      <div className="space-y-1">
        {rows.map((entry) => (
          <div
            key={String(entry.dataKey)}
            className="flex items-center gap-2 text-xs"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: entry.color }}
            />
            <span className="font-mono text-[11px] text-muted">
              {String(entry.name)}
            </span>
            <span className="tabular ml-auto pl-4 font-semibold text-text">
              {Number(entry.value).toLocaleString("en-US", {
                maximumFractionDigits: 1,
              })}{" "}
              kW
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FeederHistoryChart({
  history,
  intervalMin,
}: {
  history: FeederHistorySeries[];
  intervalMin: number;
}) {
  const withData = history.filter((h) => h.pv_kw.length > 0);

  if (withData.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-faint">
        No feeder history in this response.
      </div>
    );
  }

  const feeders = withData.map((h) => h.feeder);
  const base = withData[0];
  const rows: Row[] = base.timestamps.map((t, i) => {
    const row: Row = { t };
    for (const series of withData) {
      const v = series.pv_kw[i];
      if (typeof v === "number") row[series.feeder] = v;
    }
    return row;
  });

  const stepCount = base.timestamps.length;
  const tickInterval = Math.max(Math.floor(stepCount / 8), 0);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
        {feeders.map((feeder) => (
          <span
            key={feeder}
            className="inline-flex items-center gap-2 text-muted"
          >
            <span
              className="h-0.5 w-5 rounded-sm"
              style={{ background: feederColor(feeder) }}
            />
            <span className="font-mono text-[11px]">{feeder}</span>
          </span>
        ))}
        <span className="text-[11px] text-faint">
          simulated PV · {stepCount} steps × {intervalMin} min
        </span>
      </div>

      <div
        className="h-72 w-full sm:h-80"
        role="img"
        aria-label="Simulated per-feeder solar generation over the last 24 hours"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={rows}
            margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
          >
            <CartesianGrid
              vertical={false}
              stroke={chartColors.grid}
              strokeWidth={1}
            />
            <XAxis
              dataKey="t"
              interval={tickInterval}
              tickFormatter={axisLabel}
              tick={{ fill: chartColors.axis, fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: chartColors.grid }}
              minTickGap={18}
            />
            <YAxis
              width={52}
              tick={{ fill: chartColors.axis, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              domain={[0, "auto"]}
              tickFormatter={(v: number) => v.toLocaleString("en-US")}
            />
            <Tooltip
              content={<HistoryTooltip />}
              cursor={{ stroke: chartColors.border, strokeWidth: 1 }}
            />
            {feeders.map((feeder) => (
              <Line
                key={feeder}
                type="monotone"
                dataKey={feeder}
                name={feeder}
                stroke={feederColor(feeder)}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={false}
                activeDot={{
                  r: 4,
                  fill: feederColor(feeder),
                  stroke: chartColors.surface,
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
