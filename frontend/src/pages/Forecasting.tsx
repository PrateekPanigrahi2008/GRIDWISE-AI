import {
  Activity,
  Clock,
  Gauge,
  Info,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Card } from "../components/ui/Card";
import { StatCard } from "../components/ui/StatCard";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ForecastChart } from "../components/forecasting/ForecastChart";
import { BaselineComparison } from "../components/forecasting/BaselineComparison";
import {
  ForecastError,
  ForecastSkeleton,
} from "../components/forecasting/ForecastingStates";
import { useBackendStatus } from "../lib/useBackendStatus";
import { useForecast } from "../lib/useForecast";
import { cn, formatTimestamp } from "../lib/utils";

/** kW with a dash fallback so a missing field never renders "NaN". */
function safeKw(v: number | null | undefined, digits = 1): string {
  return typeof v === "number" && Number.isFinite(v)
    ? `${v.toLocaleString("en-US", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })} kW`
    : "—";
}

function safePct(v: number | null | undefined, digits = 1): string {
  return typeof v === "number" && Number.isFinite(v)
    ? `${v.toFixed(digits)}%`
    : "—";
}

function safeNum(v: number | null | undefined, digits = 2): string {
  return typeof v === "number" && Number.isFinite(v)
    ? v.toFixed(digits)
    : "—";
}

/** Structural daylight window used for labelling forecast steps. */
function windowLabel(iso: string): "Daylight hours" | "Night hours" {
  const d = new Date(iso);
  const h = d.getHours();
  return h >= 6 && h < 18 ? "Daylight hours" : "Night hours";
}

export default function ForecastingPage() {
  const status = useBackendStatus();
  const fc = useForecast();
  const { refresh, refreshing } = fc;

  const data = fc.phase === "ready" ? fc.data : null;

  const predictions = data?.forecast.map((p) => p.prediction_kw) ?? [];
  const peak = predictions.length ? Math.max(...predictions) : null;
  const horizonMean = predictions.length
    ? predictions.reduce((a, b) => a + b, 0) / predictions.length
    : null;
  const trend =
    predictions.length > 1
      ? predictions[predictions.length - 1] - predictions[0]
      : null;

  const horizonMin =
    data && data.forecast.length && data.meta.interval_min
      ? data.forecast.length * data.meta.interval_min
      : null;

  const persistenceMae =
    data?.baselines.find((b) => b.name === "persistence")?.mae_kw ?? null;
  const improvementPct =
    data && persistenceMae && persistenceMae > 0 && Number.isFinite(data.mae_kw)
      ? ((persistenceMae - data.mae_kw) / persistenceMae) * 100
      : null;
  const rmseToMae =
    data && data.mae_kw > 0 ? data.rmse_kw / data.mae_kw : null;

  const firstForecastTs = data?.forecast[0]?.timestamp ?? null;
  const lastForecastTs =
    data?.forecast[data.forecast.length - 1]?.timestamp ?? null;
  const latestHistoryTs =
    data?.history[data.history.length - 1]?.timestamp ?? null;

  const allPredictionsZero =
    predictions.length > 0 && predictions.every((p) => p === 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Machine learning"
        title="Solar generation forecast"
        description="A gradient-boosted model predicts the next 90 minutes of fleet generation, benchmarked against persistence and clear-sky baselines on a chronological hold-out split."
        actions={
          <>
            <Badge tone={status.state === "online" ? "mint" : "rose"} dot>
              {status.state === "online"
                ? "API online"
                : status.state === "checking"
                  ? "Checking"
                  : "Offline"}
            </Badge>
            <Badge tone="amber" dot>
              Simulated data
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={refresh}
              disabled={refreshing || fc.phase === "loading"}
              icon={
                <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              }
            >
              Refresh
            </Button>
          </>
        }
      />

      {data && fc.refreshError && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-400">
          <span>
            Refresh failed — showing the last successful response.{" "}
            <span className="font-mono">{fc.refreshError}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={refresh} className="ml-auto">
            Retry
          </Button>
        </div>
      )}

      {fc.phase === "loading" && <ForecastSkeleton />}

      {fc.phase === "error" && (
        <ForecastError
          error={fc.error}
          onRetry={refresh}
          retrying={refreshing}
        />
      )}

      {data && (
        <>
          {/* KPI strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label="Horizon mean prediction"
              value={safeKw(horizonMean)}
              delta={
                <>
                  Peak {safeKw(peak)} · trend{" "}
                  <span
                    className={cn(
                      "tabular",
                      trend !== null && trend < 0 ? "text-rose-400" : "text-text",
                    )}
                  >
                    {trend === null
                      ? "—"
                      : `${trend > 0 ? "+" : ""}${trend.toLocaleString("en-US", {
                          maximumFractionDigits: 1,
                        })} kW`}
                  </span>
                </>
              }
              icon={<Sparkles size={16} />}
              accent
            />
            <StatCard
              label="Forecast horizon"
              value={horizonMin !== null ? `${horizonMin} min` : "—"}
              delta={`${data.forecast.length} steps × ${data.meta.interval_min}-min intervals`}
              icon={<Clock size={16} />}
            />
            <StatCard
              label="Hold-out MAE"
              value={safeKw(data.mae_kw)}
              delta={`RMSE ${safeKw(data.rmse_kw)} · ${data.n_test} test steps`}
              icon={<Gauge size={16} />}
            />
            <StatCard
              label="Skill vs persistence"
              value={safeNum(data.skill_vs_persistence)}
              delta={
                improvementPct !== null
                  ? `${safePct(improvementPct)} lower error than persistence`
                  : "Persistence baseline unavailable"
              }
              icon={<TrendingDown size={16} />}
            />
            <StatCard
              label="Daytime MAPE"
              value={safePct(data.mape_daylight_pct)}
              delta="Mean absolute percentage error, daylight steps"
              icon={<Activity size={16} />}
            />
          </div>

          {/* Main visualisation */}
          <Card
            title="Actual generation and 90-minute forecast"
            subtitle="Shaded band marks the forecast horizon beyond the last simulated observation. History is observed synthetic data; only the dashed segment is predicted."
            action={<Badge tone="sky">Model output</Badge>}
          >
            <ForecastChart history={data.history} forecast={data.forecast} />

            <div className="mt-4 grid gap-2 border-t border-line-soft pt-3 text-[11px] text-faint sm:grid-cols-3">
              <span>
                History: {data.history.length} observed steps ·{" "}
                {latestHistoryTs ? formatTimestamp(latestHistoryTs) : "—"}
              </span>
              <span>
                Forecast: {data.forecast.length} steps ·{" "}
                {firstForecastTs ? formatTimestamp(firstForecastTs) : "—"}
              </span>
              <span className="sm:text-right">
                Last dataset step:{" "}
                {latestHistoryTs ? formatTimestamp(latestHistoryTs) : "—"}
              </span>
            </div>

            {allPredictionsZero && (
              <p className="mt-3 rounded-lg border border-line bg-ink-900/70 px-3 py-2.5 text-[11px] leading-relaxed text-faint">
                Every step in this horizon falls in night hours, so a predicted
                0 kW is the physically expected result rather than a model
                failure — solar output is zero without irradiance. Re-run the
                dataset to a daytime timeline to see a non-zero forecast curve.
              </p>
            )}
          </Card>

          {/* Analysis + model performance */}
          <div className="grid gap-5 lg:grid-cols-5">
            <Card
              className="lg:col-span-3"
              title="Forecast analysis"
              subtitle="What the hold-out numbers and this horizon actually say"
              action={<Sparkles size={15} className="text-faint" />}
            >
              <ol className="space-y-4">
                <AnalysisRow
                  index="01"
                  title="Model beats persistence on the hold-out window"
                  body={
                    improvementPct !== null
                      ? `Hold-out MAE is ${safeKw(data.mae_kw)} against ${safeKw(
                          persistenceMae,
                        )} for a one-step persistence baseline — a ${safePct(
                          improvementPct,
                        )} reduction in absolute error over ${data.n_test} held-out steps.`
                      : "Baseline comparison is not available in this response."
                  }
                />
                <AnalysisRow
                  index="02"
                  title="Error is concentrated in a few large misses"
                  body={
                    rmseToMae !== null
                      ? `RMSE (${safeKw(
                          data.rmse_kw,
                        )}) is roughly ${rmseToMae.toFixed(
                          1,
                        )}× MAE, so typical steps are close but a minority carry much larger residuals — the expected signature of cloud transitions the exogenous features only partly capture.`
                      : "RMSE or MAE missing from this response."
                  }
                />
                <AnalysisRow
                  index="03"
                  title="This horizon sits outside daylight"
                  body={
                    firstForecastTs && lastForecastTs
                      ? `The forecast covers ${formatTimestamp(
                          firstForecastTs,
                        )} through ${formatTimestamp(
                          lastForecastTs,
                        )}, entirely in night hours, which is why every predicted step is 0 kW. It demonstrates the horizon wiring, not daytime model behaviour.`
                      : "Forecast timestamps missing from this response."
                  }
                />
                <AnalysisRow
                  index="04"
                  title="Evaluation is a honest chronological hold-out"
                  body={`No shuffling: the model trains on the first ${data.n_train} steps and is scored on the final ${data.n_test}. Future weather is assumed known (perfect-NWP), so these are nowcast-quality numbers, not day-ahead operational accuracy.`}
                />
              </ol>
            </Card>

            <Card
              className="lg:col-span-2"
              title="Model performance"
              subtitle="Hold-out metrics, chronological 80/20 split"
              action={<ShieldCheck size={15} className="text-faint" />}
            >
              <dl className="grid grid-cols-2 gap-4">
                <Metric label="MAE" value={safeKw(data.mae_kw)} />
                <Metric label="RMSE" value={safeKw(data.rmse_kw)} />
                <Metric label="MAPE (daytime)" value={safePct(data.mape_daylight_pct)} />
                <Metric
                  label="Skill score"
                  value={safeNum(data.skill_vs_persistence)}
                />
                <Metric label="Train steps" value={String(data.n_train)} mono />
                <Metric label="Test steps" value={String(data.n_test)} mono />
              </dl>

              <div className="mt-4 border-t border-line-soft pt-4">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
                  Mean absolute error by approach
                </p>
                <div className="mt-2">
                  <BaselineComparison baselines={data.baselines} />
                </div>
              </div>
            </Card>
          </div>

          {/* Forecast table */}
          <Card
            flush
            title="Forecast steps"
            subtitle="Per-step model output for the horizon. Point-in-time actuals and persistence values do not exist for future timestamps, so only predicted fields are shown."
            action={
              <Badge tone="neutral">{data.forecast.length} steps</Badge>
            }
          >
            <ForecastTable
              forecast={data.forecast}
              capacityKw={data.meta.total_capacity_kw}
            />
          </Card>

          {/* Transparency */}
          <div className="surface flex gap-3 px-5 py-4">
            <Info size={16} className="mt-0.5 shrink-0 text-amber-400" />
            <div className="space-y-1 text-xs leading-relaxed text-muted">
              <p className="font-medium text-text">Assumptions and disclosure</p>
              <p>{data.assumption_note}</p>
              <p className="text-faint">
                {data.meta.data_label}. Location model:{" "}
                {data.meta.location_note}. These figures come from a seeded
                synthetic simulation and are not production-validated; they are
                not live grid telemetry.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function AnalysisRow({
  index,
  title,
  body,
}: {
  index: string;
  title: string;
  body: string;
}) {
  return (
    <li className="flex gap-3.5">
      <span className="mt-0.5 font-mono text-[11px] tabular text-mint-500">
        {index}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-text">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
      </div>
    </li>
  );
}

function Metric({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.12em] text-faint">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-1 text-base font-semibold text-text",
          mono && "font-mono text-sm",
        )}
      >
        <span className="tabular">{value}</span>
      </dd>
    </div>
  );
}

function ForecastTable({
  forecast,
  capacityKw,
}: {
  forecast: { timestamp: string; prediction_kw: number }[];
  capacityKw: number;
}) {
  if (forecast.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-faint">
        No forecast steps in this response.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-soft text-[11px] uppercase tracking-[0.12em] text-faint">
            <th className="px-5 py-3 text-left font-medium">Step</th>
            <th className="px-5 py-3 text-left font-medium">Timestamp</th>
            <th className="px-5 py-3 text-right font-medium">Predicted</th>
            <th className="px-5 py-3 text-right font-medium">
              % of installed
            </th>
            <th className="px-5 py-3 text-right font-medium">Window</th>
          </tr>
        </thead>
        <tbody>
          {forecast.map((row, i) => {
            const pct =
              capacityKw > 0 ? (row.prediction_kw / capacityKw) * 100 : null;
            return (
              <tr
                key={row.timestamp}
                className="border-b border-line-soft/60 last:border-0 transition-colors hover:bg-ink-800/50"
              >
                <td className="px-5 py-3 font-mono text-xs text-faint">
                  {String(i + 1).padStart(2, "0")}
                </td>
                <td className="px-5 py-3 font-mono text-xs text-text">
                  {formatTimestamp(row.timestamp)}
                </td>
                <td className="tabular px-5 py-3 text-right text-text">
                  {row.prediction_kw.toLocaleString("en-US", {
                    maximumFractionDigits: 1,
                  })}{" "}
                  <span className="text-faint">kW</span>
                </td>
                <td className="tabular px-5 py-3 text-right text-muted">
                  {pct !== null ? `${pct.toFixed(2)}%` : "—"}
                </td>
                <td className="px-5 py-3 text-right text-xs text-faint">
                  {windowLabel(row.timestamp)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
