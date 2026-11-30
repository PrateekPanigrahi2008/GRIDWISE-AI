import { useCallback, useMemo } from "react";
import {
  Activity,
  Info,
  RefreshCw,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { StatCard } from "../components/ui/StatCard";
import { FeederComparisonTable } from "../components/feeders/FeederComparisonTable";
import { FeederHistoryChart } from "../components/feeders/FeederHistoryChart";
import { FeederStatusGrid } from "../components/feeders/FeederStatusGrid";
import {
  FeederEmpty,
  FeederError,
  FeederSkeleton,
} from "../components/feeders/FeederStates";
import { RampExposure } from "../components/feeders/RampExposure";
import { UtilisationMeterList } from "../components/feeders/UtilisationMeterList";
import { deriveFeederStats, fleetTotals } from "../lib/feederStats";
import { useBackendStatus } from "../lib/useBackendStatus";
import { useFeeders } from "../lib/useFeeders";
import { useOverview } from "../lib/useOverview";
import { cn, formatKw, formatTimestamp, riskStyles } from "../lib/utils";

function safeKw(value: number | null | undefined, digits = 1): string {
  return typeof value === "number" && Number.isFinite(value)
    ? formatKw(value, digits)
    : "—";
}

function safePct(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value.toFixed(1)}%`
    : "—";
}

export default function FeedersPage() {
  const status = useBackendStatus();
  const feeders = useFeeders();
  // Per-feeder installed capacity lives on /api/overview, not /api/feeders.
  const overview = useOverview();

  const data = feeders.phase === "ready" ? feeders.data : null;
  const overviewData = overview.phase === "ready" ? overview.data : null;
  const capacityByFeeder = overviewData?.capacity_by_feeder ?? null;
  const totalCapacity =
    overviewData?.installed_capacity_kw ??
    data?.meta.total_capacity_kw ??
    null;

  const stats = useMemo(
    () => (data ? deriveFeederStats(data, capacityByFeeder) : []),
    [data, capacityByFeeder],
  );
  const fleet = useMemo(
    () => (data ? fleetTotals(stats, data, totalCapacity) : null),
    [data, stats, totalCapacity],
  );

  const refreshing = feeders.refreshing || overview.refreshing;
  const refresh = useCallback(() => {
    feeders.refresh();
    overview.refresh();
  }, [feeders, overview]);

  const windowStart = data?.history[0]?.timestamps[0] ?? null;
  const windowEndRaw = data?.history[0]?.timestamps;
  const windowEnd =
    windowEndRaw && windowEndRaw.length
      ? windowEndRaw[windowEndRaw.length - 1]
      : null;

  const highestRisk = fleet
    ? fleet.riskCounts.HIGH > 0
      ? "HIGH"
      : fleet.riskCounts.MODERATE > 0
        ? "MODERATE"
        : "LOW"
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Grid monitoring"
        title="Feeder monitoring"
        description="Per-feeder solar generation, installed capacity, utilisation, power balance and ramp exposure across three distribution feeders, with the backend's illustrative voltage-risk screening."
        actions={
          <>
            <Badge
              tone={status.state === "online" ? "mint" : status.state === "checking" ? "neutral" : "rose"}
              dot
            >
              {status.state === "online"
                ? "API online"
                : status.state === "checking"
                  ? "Checking API"
                  : "API offline"}
            </Badge>
            <Badge tone="amber" dot>
              Simulated data
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={refresh}
              disabled={refreshing || feeders.phase === "loading"}
              icon={
                <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              }
            >
              Refresh
            </Button>
          </>
        }
      />

      {data && feeders.refreshError && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-400">
          <span>
            Refresh failed — showing the last successful response.{" "}
            <span className="font-mono">{feeders.refreshError}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={refresh} className="ml-auto">
            Retry
          </Button>
        </div>
      )}

      {feeders.phase === "loading" && <FeederSkeleton />}

      {feeders.phase === "error" && (
        <FeederError
          error={feeders.error}
          onRetry={refresh}
          retrying={refreshing}
        />
      )}

      {data && data.snapshot.length === 0 && (
        <FeederEmpty totalExpected={data.meta.feeders.length} />
      )}

      {data && data.snapshot.length > 0 && fleet && (
        <>
          {/* Metric rail */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Installed capacity"
              value={safeKw(fleet.totalCapacityKw)}
              delta={`${data.meta.feeders.length} feeders · ${data.meta.n_installations} installations`}
              icon={<Zap size={16} />}
              accent
            />
            <StatCard
              label="Generation · latest step"
              value={safeKw(fleet.currentPvKw)}
              delta={
                fleet.latestStepIsDark
                  ? "Night step in the simulated timeline — physically zero"
                  : `${safePct(fleet.currentUtilPct)} of installed capacity`
              }
              icon={<Sun size={16} />}
            />
            <StatCard
              label="Generation · 24 h peak"
              value={safeKw(fleet.peakPvKw)}
              delta={`${safePct(fleet.peakUtilPct)} of capacity${
                fleet.peakTs ? ` · ${formatTimestamp(fleet.peakTs)}` : ""
              }`}
              icon={<Activity size={16} />}
            />
            <StatCard
              label="Feeder risk screening"
              value={
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2.5 py-1 text-sm",
                    highestRisk ? riskStyles[highestRisk] : "text-muted",
                  )}
                >
                  {highestRisk ?? "—"}
                </span>
              }
              delta={`${fleet.riskCounts.LOW} low · ${fleet.riskCounts.MODERATE} moderate · ${fleet.riskCounts.HIGH} high`}
              icon={<ShieldCheck size={16} />}
            />
          </div>

          {fleet.latestStepIsDark && (
            <div className="flex items-start gap-3 rounded-[var(--radius-card)] border border-line bg-ink-850 px-4 py-3">
              <Info size={15} className="mt-0.5 shrink-0 text-sky-400" />
              <p className="text-xs leading-relaxed text-muted">
                The latest step of the simulated timeline falls outside daylight
                hours, so point-in-time generation is 0 kW on every feeder. The
                24-hour series and peak utilisation below come from the same
                window and are unaffected.
              </p>
            </div>
          )}

          {/* Generation history */}
          <Card
            title={`Generation by feeder — last ${data.history_window_hours} hours`}
            subtitle="Simulated AC output per feeder at each 15-minute dataset step. Series are plotted on one axis; utilisation rescales them against per-feeder capacity further down."
            action={<Badge tone="amber">Simulated</Badge>}
          >
            <FeederHistoryChart
              history={data.history}
              intervalMin={data.meta.interval_min}
            />
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line-soft pt-3 text-[11px] text-faint">
              <span>
                Window:{" "}
                {windowStart ? formatTimestamp(windowStart) : "—"} →{" "}
                {windowEnd ? formatTimestamp(windowEnd) : "—"}
              </span>
              <span className="tabular">
                {data.history[0]?.pv_kw.length ?? 0} steps ·{" "}
                {data.meta.interval_min}-min interval
              </span>
            </div>
          </Card>

          {/* Utilisation + ramp */}
          <div className="grid gap-5 lg:grid-cols-5">
            <Card
              className="lg:col-span-3"
              title="Capacity utilisation"
              subtitle="Bar is the 24-hour peak share of installed capacity; the tick marks utilisation at the latest simulated step."
              action={<Zap size={15} className="text-faint" />}
            >
              <UtilisationMeterList stats={stats} />
              {capacityByFeeder === null && (
                <p className="mt-4 rounded-lg border border-dashed border-line-strong bg-ink-900/60 px-3 py-2 text-[11px] leading-relaxed text-faint">
                  Per-feeder capacity is unavailable because GET /api/overview
                  has not returned. Retry to restore utilisation.
                </p>
              )}
            </Card>

            <Card
              className="lg:col-span-2"
              title="Ramp exposure"
              subtitle="Maximum absolute PV ramp per feeder in this window."
              action={<Activity size={15} className="text-faint" />}
            >
              <RampExposure stats={stats} />
            </Card>
          </div>

          {/* Detailed comparison */}
          <Card
            flush
            title="Feeder comparison"
            subtitle="Every value joined from GET /api/feeders and the per-feeder installed capacity on GET /api/overview. Click a column heading to sort."
            action={<Badge tone="neutral">{stats.length} feeders</Badge>}
          >
            <FeederComparisonTable stats={stats} />
          </Card>

          {/* Status indicators */}
          <Card
            title="Feeder status indicators"
            subtitle="Screening flags exactly as returned by the backend — reverse power flow, voltage-rise screen and assumed ratings."
            action={<Badge tone="amber">Illustrative screening</Badge>}
          >
            <FeederStatusGrid stats={stats} />
          </Card>

          {/* Disclosure */}
          <div className="surface flex gap-3 px-5 py-4">
            <Info size={16} className="mt-0.5 shrink-0 text-amber-400" />
            <div className="space-y-1 text-xs leading-relaxed text-muted">
              <p className="font-medium text-text">
                Simulation disclosure
              </p>
              <p>{data.disclaimer}</p>
              <p className="text-faint">
                {data.meta.data_label}. Location model:{" "}
                {data.meta.location_note}. Feeder ratings and export limits are
                documented engineering assumptions (rating ≈ 1.5× peak load,
                export limit = 40% of rating), not audited network data. Risk
                classes and voltage-screen flags are illustrative screening
                heuristics — they are not voltage predictions, statutory
                violations or operational directives, and nothing on this page
                is live grid telemetry.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
