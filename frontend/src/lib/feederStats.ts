import type {
  FeedersResponse,
} from "./api";
import type { RiskClass } from "./utils";

type FeederHistorySeries = FeedersResponse["history"][number];

/**
 * Per-feeder derived view.
 *
 * Everything here is computed from fields the backend actually returns:
 * the snapshot (latest simulated step) and the 24-hour history series.
 * `capacityKw` comes from GET /api/overview's `capacity_by_feeder` — the
 * feeders endpoint does not carry installed capacity per feeder.
 */
export interface FeederStat {
  feeder: string;
  capacityKw: number | null;
  currentPvKw: number;
  currentUtilPct: number | null;
  peakPvKw: number;
  peakUtilPct: number | null;
  peakTs: string | null;
  peakLoadKw: number;
  avgLoadKw: number;
  ratingKw: number;
  exportLimitKw: number;
  netKw: number;
  estExportKw: number;
  riskClass: RiskClass;
  reverseFlow: boolean;
  voltageFlagged: boolean;
  maxRampKwPerMin: number;
  historyPoints: number;
}

function seriesFor(
  history: FeederHistorySeries[],
  feeder: string,
): FeederHistorySeries | undefined {
  return history.find((h) => h.feeder === feeder);
}

function peakOf(values: number[]): { value: number; index: number } {
  let value = 0;
  let index = -1;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (Number.isFinite(v) && v > value) {
      value = v;
      index = i;
    }
  }
  return { value, index };
}

function pct(part: number, whole: number | null): number | null {
  if (whole === null || !Number.isFinite(whole) || whole <= 0) return null;
  if (!Number.isFinite(part)) return null;
  return (part / whole) * 100;
}

export function deriveFeederStats(
  data: FeedersResponse,
  capacityByFeeder: Record<string, number> | null,
): FeederStat[] {
  return data.snapshot.map((row: FeedersResponse["snapshot"][number]) => {
    const series = seriesFor(data.history, row.feeder);
    const pv = series?.pv_kw ?? [];
    const load = series?.load_kw ?? [];
    const peak = peakOf(pv);
    const capacity =
      capacityByFeeder && Number.isFinite(capacityByFeeder[row.feeder])
        ? capacityByFeeder[row.feeder]
        : null;

    const avgLoad =
      load.length > 0
        ? load.reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0) /
          load.length
        : 0;

    return {
      feeder: row.feeder,
      capacityKw: capacity,
      currentPvKw: row.pv_kw,
      currentUtilPct: pct(row.pv_kw, capacity),
      peakPvKw: peak.value,
      peakUtilPct: pct(peak.value, capacity),
      peakTs: peak.index >= 0 ? (series?.timestamps[peak.index] ?? null) : null,
      peakLoadKw: load.length ? Math.max(...load) : 0,
      avgLoadKw: avgLoad,
      ratingKw: row.rating_kw,
      exportLimitKw: row.export_limit_kw,
      netKw: row.net_kw,
      estExportKw: row.est_export_kw,
      riskClass: row.risk_class as RiskClass,
      reverseFlow: row.reverse_flow,
      voltageFlagged: row.voltage_screen_flagged,
      maxRampKwPerMin: series?.max_abs_ramp_kw_per_min ?? 0,
      historyPoints: pv.length,
    };
  });
}

export interface FleetTotals {
  /** Installed PV capacity across the feeders (from /api/overview). */
  totalCapacityKw: number | null;
  currentPvKw: number;
  currentUtilPct: number | null;
  /** Highest summed PV across the 24-hour window (timestamps are aligned). */
  peakPvKw: number;
  peakTs: string | null;
  peakUtilPct: number | null;
  riskCounts: Record<RiskClass, number>;
  /** True when the latest simulated step carries no generation (night step). */
  latestStepIsDark: boolean;
  /** Summed load across feeders at the latest step. */
  currentLoadKw: number;
  maxRampFeeder: string | null;
  maxRampKwPerMin: number;
}

export function fleetTotals(
  stats: FeederStat[],
  data: FeedersResponse,
  totalCapacityKw: number | null,
): FleetTotals {
  const riskCounts: Record<RiskClass, number> = {
    LOW: 0,
    MODERATE: 0,
    HIGH: 0,
  };
  for (const s of stats) riskCounts[s.riskClass] += 1;

  // Sum PV across feeders at each aligned index.
  const first = data.history[0];
  const length = first
    ? Math.min(...data.history.map((h) => h.pv_kw.length))
    : 0;
  const fleet: number[] = [];
  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (const h of data.history) sum += h.pv_kw[i] ?? 0;
    fleet.push(sum);
  }
  const peak = peakOf(fleet);

  const currentPvKw = stats.reduce((sum, s) => sum + (s.currentPvKw || 0), 0);
  const currentLoadKw = data.snapshot.reduce((sum, r) => sum + r.load_kw, 0);

  let maxRampFeeder: string | null = null;
  let maxRampKwPerMin = 0;
  for (const s of stats) {
    if (s.maxRampKwPerMin > maxRampKwPerMin) {
      maxRampKwPerMin = s.maxRampKwPerMin;
      maxRampFeeder = s.feeder;
    }
  }

  return {
    totalCapacityKw:
      totalCapacityKw ?? data.meta.total_capacity_kw ?? null,
    currentPvKw,
    currentUtilPct: pct(currentPvKw, totalCapacityKw),
    peakPvKw: peak.value,
    peakTs: peak.index >= 0 ? (first?.timestamps[peak.index] ?? null) : null,
    peakUtilPct: pct(peak.value, totalCapacityKw),
    riskCounts,
    latestStepIsDark: currentPvKw < 0.5,
    currentLoadKw,
    maxRampFeeder,
    maxRampKwPerMin,
  };
}
