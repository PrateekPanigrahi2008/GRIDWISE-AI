import {
  Clock,
  Gauge,
  Info,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Card } from "../components/ui/Card";
import { StatCard } from "../components/ui/StatCard";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { GenerationHistoryChart } from "../components/overview/GenerationHistoryChart";
import { FeederSnapshotTable } from "../components/overview/FeederSnapshotTable";
import { FleetCompositionChart } from "../components/overview/FleetCompositionChart";
import {
  OverviewError,
  OverviewSkeleton,
} from "../components/overview/DashboardStates";
import { useBackendStatus } from "../lib/useBackendStatus";
import { useOverview } from "../lib/useOverview";
import { cn, formatKw, formatTimestamp, riskStyles } from "../lib/utils";

/** Signed kW delta, e.g. "+42.3 kW". */
function signedKw(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toLocaleString("en-US", {
    maximumFractionDigits: 1,
  })} kW`;
}

/** kW with a dash fallback, so a missing field never renders "NaN". */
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

export default function OverviewPage() {
  const status = useBackendStatus();
  const overview = useOverview();
  const { refresh, refreshing } = overview;

  const data = overview.phase === "ready" ? overview.data : null;
  const updatedAt = overview.phase === "ready" ? overview.updatedAt : null;

  const headerActions = (
    <>
      <Badge tone="amber" dot>
        Simulated data
      </Badge>
      <Button
        variant="secondary"
        size="sm"
        onClick={refresh}
        disabled={refreshing || overview.phase === "loading"}
        icon={<RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />}
      >
        Refresh
      </Button>
    </>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Executive dashboard"
        title="Distribution grid intelligence at a glance"
        description="Fleet-wide solar generation, 90-minute forecasting and feeder-level screening for a simulated 100-installation, three-feeder network."
        actions={headerActions}
      />

      {data && overview.refreshError && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-400">
          <span>
            Refresh failed — showing the last successful response.{" "}
            <span className="font-mono">{overview.refreshError}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={refresh} className="ml-auto">
            Retry
          </Button>
        </div>
      )}

      {overview.phase === "loading" && <OverviewSkeleton />}

      {overview.phase === "error" && (
        <OverviewError
          error={overview.error}
          onRetry={refresh}
          retrying={refreshing}
        />
      )}

      {data && updatedAt && (
        <>
          {/* Metric rail */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Installed capacity"
              value={safeKw(data.installed_capacity_kw)}
              delta={`${data.n_installations} installations · ${data.n_feeders} feeders`}
              icon={<Zap size={16} />}
              accent
            />
            <StatCard
              label="Latest generation"
              value={safeKw(data.current_pv_kw)}
              delta={`${safePct(data.current_capacity_pct)} of installed capacity · latest simulated step`}
              icon={<Sun size={16} />}
            />
            <StatCard
              label="90-min forecast"
              value={safeKw(data.forecast_avg_kw)}
              delta={`Horizon mean · ${signedKw(data.forecast_delta_kw)} vs current`}
              icon={<Gauge size={16} />}
            />
            <StatCard
              label="Grid risk status"
              value={
                <span className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full border px-2.5 py-1 text-sm",
                      riskStyles[data.grid_risk_status],
                    )}
                  >
                    {data.grid_risk_status}
                  </span>
                </span>
              }
              delta={`${data.feeders_high_risk} high · ${data.feeders_moderate_risk} moderate feeders`}
              icon={<ShieldCheck size={16} />}
            />
          </div>

          {/* Generation history + run context */}
          <div className="grid gap-5 lg:grid-cols-3">
            <Card
              className="lg:col-span-2"
              title="Fleet generation — last 48 hours"
              subtitle="Simulated fleet AC output at 15-minute resolution. All points below the installed-capacity ceiling of a seeded synthetic dataset."
              action={<Badge tone="amber">Simulated</Badge>}
            >
              <GenerationHistoryChart history={data.history} />
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-faint">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={12} /> Latest dataset step:{" "}
                  <span className="font-mono text-muted">
                    {formatTimestamp(data.latest_dataset_step.timestamp)}
                  </span>
                </span>
                <span className="tabular">
                  {data.history.length} points · {data.meta.interval_min}-min interval
                </span>
              </div>
            </Card>

            <Card
              title="Run context"
              subtitle="Dataset provenance for every value on this page"
              action={
                <Badge tone={status.state === "online" ? "mint" : "rose"} dot>
                  {status.state === "online"
                    ? "API online"
                    : status.state === "checking"
                      ? "Checking"
                      : "Offline"}
                </Badge>
              }
            >
              <dl className="space-y-3.5 text-sm">
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-faint">
                    Latest dataset timestamp
                  </dt>
                  <dd className="mt-1 font-mono text-xs text-text">
                    {formatTimestamp(data.latest_dataset_step.timestamp)}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3 border-t border-line-soft pt-3">
                  <dt className="text-muted">Dataset</dt>
                  <dd className="text-right text-xs leading-relaxed text-text">
                    {data.meta.data_label}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3 border-t border-line-soft pt-3">
                  <dt className="text-muted">Coverage</dt>
                  <dd className="text-right text-xs text-text">
                    48 h history · 90-min forecast horizon
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3 border-t border-line-soft pt-3">
                  <dt className="text-muted">Location model</dt>
                  <dd className="text-right text-xs leading-relaxed text-text">
                    {data.meta.location_note}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3 border-t border-line-soft pt-3">
                  <dt className="text-muted">Last fetched</dt>
                  <dd className="tabular text-right text-xs text-text">
                    {new Date(updatedAt).toLocaleTimeString("en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 rounded-lg border border-line bg-ink-900/70 px-3 py-2.5 text-[11px] leading-relaxed text-faint">
                Values advance only when the simulated timeline is regenerated —
                this is a seeded synthetic dataset, not live feeder telemetry.
              </p>
            </Card>
          </div>

          {/* Feeder snapshot */}
          <Card
            flush
            title="Feeder snapshot"
            subtitle="Latest simulated step per feeder · net balance is metered load minus local generation"
            action={<Badge tone="neutral">{data.feeder_snapshot.length} feeders</Badge>}
          >
            <FeederSnapshotTable rows={data.feeder_snapshot} />
          </Card>

          {/* Capacity distribution */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card
              title="Fleet composition"
              subtitle="Installed capacity split by customer type"
              action={<Layers size={15} className="text-faint" />}
            >
              <FleetCompositionChart
                fleet={data.fleet_composition}
                nInstallations={data.n_installations}
              />
            </Card>

            <Card
              title="Capacity by feeder"
              subtitle="Installed capacity connected to each distribution feeder"
              action={<Zap size={15} className="text-faint" />}
            >
              <CapacityByFeeder
                data={data.capacity_by_feeder}
                total={data.installed_capacity_kw}
              />
            </Card>
          </div>

          {/* Transparency */}
          <div className="surface flex gap-3 px-5 py-4">
            <Info size={16} className="mt-0.5 shrink-0 text-amber-400" />
            <div className="space-y-1 text-xs leading-relaxed text-muted">
              <p className="font-medium text-text">Simulation disclosure</p>
              <p>{data.disclaimer}</p>
              <p className="text-faint">
                Grid-risk indicators (LOW / MODERATE / HIGH) are illustrative
                screening heuristics based on reverse-flow and modelled
                voltage proxies — they are not voltage predictions or
                operational directives. Nothing on this page is live
                real-world telemetry.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Simple ranked capacity bars — one measure, so a single hue carries no identity. */
function CapacityByFeeder({
  data,
  total,
}: {
  data: Record<string, number>;
  total: number;
}) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-faint">
        No per-feeder capacity in this response.
      </p>
    );
  }
  const max = Math.max(...rows.map(([, v]) => v), 1);

  return (
    <ul className="space-y-4">
      {rows.map(([feeder, kw]) => (
        <li key={feeder}>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="font-mono text-xs text-text">{feeder}</span>
            <span className="tabular text-xs text-muted">
              {kw.toLocaleString("en-US", { maximumFractionDigits: 1 })} kW
              <span className="ml-2 text-faint">
                {total > 0 ? Math.round((kw / total) * 100) : 0}%
              </span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink-750">
            <div
              className="h-full rounded-full bg-mint-500"
              style={{ width: `${Math.max((kw / max) * 100, 2)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
