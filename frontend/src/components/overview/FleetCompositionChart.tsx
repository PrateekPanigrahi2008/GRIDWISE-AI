import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { OverviewResponse } from "../../lib/api";
import { chartColors, tooltipStyle } from "../../lib/chart";

/* Two-category fixed palette (validated: mint ↔ sky, CVD ΔE 23.2 deutan).
   Color is assigned by index in this fixed order, never cycled. */
const SLICE_COLORS = [chartColors.mint, chartColors.sky] as const;

interface FleetCompositionProps {
  fleet: OverviewResponse["fleet_composition"];
  nInstallations: number;
}

export function FleetCompositionChart({
  fleet,
  nInstallations,
}: FleetCompositionProps) {
  if (fleet.length < 2) {
    return (
      <p className="px-5 py-8 text-center text-sm text-faint">
        Fleet composition needs at least two customer types — the API returned{" "}
        {fleet.length}.
      </p>
    );
  }

  const totalKw = fleet.reduce(
    (sum, row) => sum + (Number.isFinite(row.capacity_kw) ? row.capacity_kw : 0),
    0,
  );

  return (
    <div>
      <div className="h-44" role="img" aria-label="Installed capacity split by customer type">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={fleet}
              dataKey="capacity_kw"
              nameKey="customer_type"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={3}
              strokeWidth={0}
              isAnimationActive={false}
            >
              {fleet.map((_, i) => (
                <Cell
                  key={fleet[i].customer_type}
                  fill={SLICE_COLORS[i] ?? chartColors.axis}
                />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload;
                if (!active || !row) return null;
                const pct =
                  totalKw > 0 ? Math.round((row.capacity_kw / totalKw) * 100) : 0;
                return (
                  <div style={tooltipStyle}>
                    <div className="text-xs font-medium capitalize text-text">
                      {row.customer_type}
                    </div>
                    <div className="tabular mt-1 text-[11px] text-muted">
                      {row.capacity_kw.toLocaleString("en-US", {
                        maximumFractionDigits: 1,
                      })}{" "}
                      kW · {pct}% · {row.installations} inst.
                    </div>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <ul className="mt-4 space-y-2">
        {fleet.map((row, i) => (
          <li key={row.customer_type} className="flex items-center gap-2.5 text-sm">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ background: SLICE_COLORS[i] }}
            />
            <span className="capitalize text-muted">{row.customer_type}</span>
            <span className="tabular ml-auto text-text">
              {row.capacity_kw.toLocaleString("en-US", {
                maximumFractionDigits: 1,
              })}{" "}
              kW
            </span>
            <span className="tabular w-24 text-right text-xs text-faint">
              {row.installations}/{nInstallations} inst.
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
