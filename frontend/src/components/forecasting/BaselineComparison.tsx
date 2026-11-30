import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import type { ForecastResponse } from "../../lib/api";
import { chartColors } from "../../lib/chart";

const LABELS: Record<string, string> = {
  ml_model: "ML model",
  persistence: "Persistence",
  clear_sky: "Clear-sky",
};

function label(name: string): string {
  return LABELS[name] ?? name.replace(/_/g, " ");
}

export function BaselineComparison({
  baselines,
}: {
  baselines: ForecastResponse["baselines"];
}) {
  const rows = baselines
    .filter((b) => Number.isFinite(b.mae_kw))
    .map((b) => ({ key: b.name, name: label(b.name), mae: b.mae_kw }))
    .sort((a, b) => a.mae - b.mae);

  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-faint">
        No baseline metrics in this response.
      </p>
    );
  }

  const best = rows[0];

  return (
    <div>
      <div
        className="w-full"
        style={{ height: Math.max(rows.length * 52, 140) }}
        role="img"
        aria-label="Mean absolute error by model and baseline, lower is better"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 4, right: 64, bottom: 4, left: 0 }}
            barCategoryGap="28%"
          >
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              width={92}
              tick={{ fill: chartColors.axis, fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <Bar dataKey="mae" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {rows.map((r) => (
                <Cell
                  key={r.key}
                  fill={r.key === "ml_model" ? chartColors.mint : chartColors.axis}
                />
              ))}
              <LabelList
                dataKey="mae"
                position="right"
                formatter={(v) =>
                  typeof v === "number"
                    ? `${v.toLocaleString("en-US", {
                        maximumFractionDigits: 1,
                      })} kW`
                    : ""
                }
                style={{ fill: "#8fa0b8", fontSize: 11 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-faint">
        Mean absolute error over the same chronological hold-out window — lower
        is better. Best performer:{" "}
        <span className="text-text">{best.name}</span> at{" "}
        <span className="tabular">
          {best.mae.toLocaleString("en-US", { maximumFractionDigits: 1 })} kW
        </span>
        .
      </p>
    </div>
  );
}
