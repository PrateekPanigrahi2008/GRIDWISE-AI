import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Gauge,
  RotateCcw,
  RefreshCw,
  Sun,
  Zap,
} from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { StatCard } from "../components/ui/StatCard";
import { CloudControl } from "../components/cloud/CloudControl";
import { CloudImpactChart } from "../components/cloud/CloudImpactChart";
import {
  ScenarioComparison,
  type ScenarioRow,
} from "../components/cloud/ScenarioComparison";
import { CloudError, CloudSkeleton } from "../components/cloud/CloudStates";
import { FeederSnapshotTable } from "../components/overview/FeederSnapshotTable";
import { api } from "../lib/api";
import { useBackendStatus } from "../lib/useBackendStatus";
import {
  DEFAULT_PARAMS,
  paramsKey,
  useCloudSimulation,
  type CloudParams,
} from "../lib/useCloudSimulation";
import { formatTimestamp, cn } from "../lib/utils";

const DEBOUNCE_MS = 380;

function splitMoment(iso: string | null): { day: string | null; time: string | null } {
  if (!iso) return { day: null, time: null };
  return { day: iso.slice(0, 10), time: iso.slice(11, 16) };
}

function num(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export default function CloudSimulatorPage() {
  const backend = useBackendStatus();
  const { state, run, running, error, moments } = useCloudSimulation();

  const [coverPct, setCoverPct] = useState(50);
  const [moment, setMoment] = useState<string | null>(null);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstRender = useRef(true);
  const pageMounted = useRef(true);
  // Bumped on reset so a comparison that resolves late cannot repopulate state.
  const comparisonToken = useRef(0);

  const [comparison, setComparison] = useState<{
    key: string;
    rows: ScenarioRow[];
  } | null>(null);
  const [comparisonRunning, setComparisonRunning] = useState(false);
  const [comparisonError, setComparisonError] = useState<string | null>(null);

  const data = state.phase === "ready" ? state.data : null;
  const appliedParams = state.phase === "ready" ? state.params : null;
  const impact = data?.impact ?? null;

  const currentParams: CloudParams = {
    cover: coverPct / 100,
    ...splitMoment(moment),
  };
  const dirty = appliedParams
    ? paramsKey(appliedParams) !== paramsKey(currentParams)
    : false;

  useEffect(() => {
    pageMounted.current = true;
    return () => {
      pageMounted.current = false;
    };
  }, []);

  // Debounced auto-run: one request per settled slider position.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void run({ cover: coverPct / 100, ...splitMoment(moment) });
    }, DEBOUNCE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [coverPct, moment, run]);

  const runNow = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    void run(currentParams, true);
  };

  const reset = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    comparisonToken.current += 1;
    setCoverPct(50);
    setMoment(null);
    setComparison(null);
    setComparisonError(null);
    setComparisonRunning(false);
    void run(DEFAULT_PARAMS, true);
  };

  const runComparison = useCallback(async () => {
    if (!appliedParams || comparisonRunning) return;
    const token = ++comparisonToken.current;
    const covers = [
      ...new Set([0, Number(appliedParams.cover.toFixed(4)), 1]),
    ].sort((a, b) => a - b);

    setComparisonRunning(true);
    setComparisonError(null);
    try {
      const responses = await Promise.all(
        covers.map((cover) =>
          api.cloudSimulate({
            cloud_cover: cover,
            day: appliedParams.day,
            time: appliedParams.time,
          }),
        ),
      );
      if (!pageMounted.current || token !== comparisonToken.current) return;
      setComparison({
        key: paramsKey(appliedParams),
        rows: responses.map((r) => ({
          cover: r.impact.cloud_cover,
          pvSimKw: r.impact.pv_sim_kw,
          changeKw: r.impact.change_kw,
          changePct: r.impact.change_pct,
          rampKwPerMin: r.impact.ramp_kw_per_min,
        })),
      });
    } catch (err) {
      if (!pageMounted.current || token !== comparisonToken.current) return;
      setComparisonError(
        err instanceof Error ? err.message : "Scenario comparison failed",
      );
    } finally {
      if (pageMounted.current && token === comparisonToken.current) {
        setComparisonRunning(false);
      }
    }
  }, [appliedParams, comparisonRunning]);

  const connectionTone =
    backend.state === "online"
      ? "mint"
      : backend.state === "checking"
        ? "neutral"
        : "rose";
  const connectionLabel =
    backend.state === "online"
      ? "API online"
      : backend.state === "checking"
        ? "Checking API"
        : "API offline";

  const reductionKw = impact ? -impact.change_kw : null;
  const reductionPct =
    impact && impact.change_pct !== null ? -impact.change_pct : null;
  const isReduction = impact ? impact.change_kw < -0.05 : false;
  const isIncrease = impact ? impact.change_kw > 0.05 : false;

  const transmissionPct =
    impact && impact.ghi_clear_wm2 > 0
      ? (impact.ghi_sim_wm2 / impact.ghi_clear_wm2) * 100
      : null;

  const capacityShare =
    impact && data && data.meta.total_capacity_kw > 0
      ? (impact.pv_sim_kw / data.meta.total_capacity_kw) * 100
      : null;

  const comparisonStale =
    comparison !== null &&
    appliedParams !== null &&
    comparison.key !== paramsKey(appliedParams);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Scenario simulation"
        title="Cloud impact simulator"
        description="Drive a synthetic sky from clear to overcast and watch the backend recompute irradiance, PV output, ramp exposure and feeder state at a chosen 15-minute step of the simulated dataset."
        actions={
          <>
            <Badge tone={connectionTone} dot>
              {connectionLabel}
            </Badge>
            <Badge tone="amber">Simulated</Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={reset}
              disabled={running}
              icon={<RotateCcw size={13} />}
            >
              Reset
            </Button>
          </>
        }
      />

      {error && data && (
        <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-rose-400/30 bg-rose-400/[0.07] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-400" />
            <p className="text-xs leading-relaxed text-muted">
              Showing the last successful simulation (
              {formatTimestamp(data.impact.timestamp)}). The latest request
              failed:{" "}
              <span className="font-mono text-[11px] text-rose-400">
                {error}
              </span>
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={runNow}
            disabled={running}
            icon={
              <RefreshCw size={13} className={running ? "animate-spin" : ""} />
            }
          >
            Retry
          </Button>
        </div>
      )}

      {state.phase === "loading" && <CloudSkeleton />}

      {state.phase === "error" && (
        <CloudError
          error={state.error}
          onRetry={runNow}
          retrying={running}
        />
      )}

      {data && impact && (
        <>
          <CloudControl
            coverPct={coverPct}
            onCoverChange={setCoverPct}
            moment={moment}
            onMomentChange={setMoment}
            moments={moments}
            appliedMomentLabel={formatTimestamp(impact.timestamp)}
            running={running}
            dirty={dirty}
            onRun={runNow}
          />

          {data.warning && (
            <div className="flex items-start gap-3 rounded-[var(--radius-card)] border border-amber-400/30 bg-amber-400/[0.07] px-4 py-3">
              <AlertTriangle
                size={16}
                className="mt-0.5 shrink-0 text-amber-400"
              />
              <p className="text-xs leading-relaxed text-muted">
                {data.warning}{" "}
                <span className="text-faint">
                  Cloud cover still attenuates irradiance, but there is no solar
                  generation to reduce at this step.
                </span>
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label="Baseline generation"
              value={`${num(impact.pv_now_kw, 1)} kW`}
              delta={
                impact.is_daytime
                  ? "Dataset generation at this step"
                  : "Night step — physically zero"
              }
              icon={<Sun size={15} />}
            />
            <StatCard
              label="Under simulated sky"
              value={`${num(impact.pv_sim_kw, 1)} kW`}
              delta={
                capacityShare !== null
                  ? `${num(capacityShare, 1)} % of installed capacity`
                  : "Cloud-adjusted output"
              }
              accent
              icon={<Zap size={15} />}
            />
            <StatCard
              label={
                isIncrease
                  ? "Generation increase"
                  : isReduction
                    ? "Generation reduction"
                    : "Change vs baseline"
              }
              value={`${num(reductionKw !== null ? Math.abs(reductionKw) : null, 1)} kW`}
              delta={
                <span
                  className={cn(
                    "inline-flex items-center gap-1",
                    isReduction
                      ? "text-rose-400"
                      : isIncrease
                        ? "text-mint-300"
                        : "text-muted",
                  )}
                >
                  {isReduction && <ArrowDownRight size={12} />}
                  {isIncrease && <ArrowUpRight size={12} />}
                  {reductionPct !== null
                    ? `${num(Math.abs(reductionPct), 1)} % vs baseline`
                    : "No percentage at this step"}
                </span>
              }
              icon={<Activity size={15} />}
            />
            <StatCard
              label="Simulated irradiance"
              value={`${num(impact.ghi_sim_wm2, 0)} W/m²`}
              delta={`Clear-sky reference ${num(impact.ghi_clear_wm2, 0)} W/m²`}
              icon={<Gauge size={15} />}
            />
            <StatCard
              label="Grid-interaction ramp"
              value={`${impact.ramp_kw_per_min > 0 ? "+" : ""}${num(impact.ramp_kw_per_min, 1)} kW/min`}
              delta="Over a 10-minute settling window"
              icon={<Activity size={15} />}
            />
          </div>

          <Card
            title="Generation history and cloud-adjusted forecast"
            subtitle="History is the dataset's own simulated PV up to the simulation moment. The two forward traces start at the next 15-minute step and differ only in the simulated cloud cover."
            action={
              <span className="font-mono text-[11px] text-faint">
                {data.forecast_cloud_kw.length} × {data.meta.interval_min} min
              </span>
            }
          >
            <CloudImpactChart
              history={data.history}
              forecastTimestamps={data.forecast_timestamps}
              baselineKw={data.forecast_baseline_kw}
              cloudKw={data.forecast_cloud_kw}
              moment={impact.timestamp}
            />
          </Card>

          <div className="grid gap-5 lg:grid-cols-5">
            <Card
              className="lg:col-span-3"
              title="Impact analysis"
              subtitle="Derived from the values returned by this simulation."
            >
              <ol className="space-y-4">
                <AnalysisRow
                  index="01"
                  title="Irradiance transmission"
                  body={
                    transmissionPct !== null ? (
                      <>
                        A {num(impact.cloud_cover * 100, 0)} % simulated cloud
                        cover transmits {num(transmissionPct, 1)} % of clear-sky
                        irradiance — {num(impact.ghi_sim_wm2, 0)} of{" "}
                        {num(impact.ghi_clear_wm2, 0)} W/m². Attenuation scales
                        with cloud-cover<sup>1.5</sup>, so marginal losses grow
                        as the sky thickens.
                      </>
                    ) : (
                      "No clear-sky irradiance at this step, so transmission is undefined."
                    )
                  }
                />
                <AnalysisRow
                  index="02"
                  title="Generation response"
                  body={
                    <>
                      Output follows irradiance with a cell-temperature derate
                      and is capped at installed capacity. At this step the
                      fleet moves from {num(impact.pv_now_kw, 1)} kW to{" "}
                      {num(impact.pv_sim_kw, 1)} kW
                      {reductionPct !== null && isReduction
                        ? `, a ${num(Math.abs(reductionPct), 1)} % reduction.`
                        : isIncrease && reductionPct !== null
                          ? `, a ${num(Math.abs(reductionPct), 1)} % increase over the dataset's own sky.`
                          : "."}
                    </>
                  }
                />
                <AnalysisRow
                  index="03"
                  title="Ramp exposure"
                  body={
                    <>
                      The change of {num(impact.change_kw, 1)} kW maps to{" "}
                      {num(impact.ramp_kw_per_min, 2)} kW/min when the cloud
                      transition is assumed to settle over 10 minutes. That
                      settling window is an engineering assumption, not a
                      measured cloud transit.
                    </>
                  }
                />
                <AnalysisRow
                  index="04"
                  title="What this simulation is not"
                  body="The dataset is synthetic and the forward traces come from a trained model with the cloud input overridden — no numerical weather prediction, observation feed or live telemetry is involved. Treat the numbers as a controlled what-if, not a forecast of real sky conditions."
                />
              </ol>
            </Card>

            <Card
              className="lg:col-span-2"
              title="Atmospheric response"
              subtitle="Incoming irradiance under the selected sky."
            >
              <div>
                <div className="flex items-end justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
                    Transmission
                  </span>
                  <span className="tabular text-2xl font-semibold text-text">
                    {transmissionPct !== null ? `${num(transmissionPct, 1)} %` : "—"}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-700">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, transmissionPct ?? 0))}%`,
                      background: "linear-gradient(90deg, #52a9ff, #22d980)",
                    }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-faint">
                  Share of clear-sky GHI reaching the array.
                </p>
              </div>

              <dl className="mt-5 space-y-2.5 border-t border-line-soft pt-4 text-xs">
                <Metric
                  label="Clear-sky GHI"
                  value={`${num(impact.ghi_clear_wm2, 0)} W/m²`}
                />
                <Metric
                  label="Simulated GHI"
                  value={`${num(impact.ghi_sim_wm2, 0)} W/m²`}
                />
                <Metric
                  label="Cloud cover applied"
                  value={`${num(impact.cloud_cover * 100, 0)} %`}
                />
                <Metric label="Fleet capacity" value={`${num(data.meta.total_capacity_kw, 0)} kW`} />
                <Metric
                  label="Installations"
                  value={num(data.meta.n_installations, 0)}
                />
              </dl>

              <p className="mt-4 rounded-lg border border-dashed border-line-strong bg-ink-900/60 px-3 py-2.5 text-[11px] leading-relaxed text-faint">
                Sky is synthetic. Irradiance and generation are outputs of the
                project's simulation engine.
              </p>
            </Card>
          </div>

          <ScenarioComparison
            rows={comparison?.rows ?? null}
            baselineKw={impact.pv_now_kw}
            selectedCover={appliedParams?.cover ?? null}
            running={comparisonRunning}
            error={comparisonError}
            stale={comparisonStale}
            onRun={runComparison}
            disabled={!appliedParams}
          />

          <Card
            flush
            title="Feeder state under the simulated sky"
            subtitle="Feeder snapshot recomputed by the backend with this cloud cover. Risk classes are illustrative voltage/export screening heuristics."
          >
            <FeederSnapshotTable rows={data.feeder_snapshot} />
          </Card>

          <div className="surface px-5 py-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">
                Simulation disclosure
              </p>
              <span className="font-mono text-[11px] text-muted">
                {data.meta.data_label}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              All figures on this page are outputs of a seeded synthetic
              simulation — not live grid telemetry and not a weather forecast.
              The selected cloud cover overrides the dataset's sky, while
              temperature and time-of-day features stay fixed.{" "}
              <span className="text-faint">{data.meta.location_note}</span>
            </p>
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
  body: React.ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 font-mono text-[11px] text-mint-400">
        {index}
      </span>
      <div className="min-w-0">
        <h4 className="text-xs font-semibold text-text">{title}</h4>
        <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
      </div>
    </li>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular font-medium text-text">{value}</dd>
    </div>
  );
}
