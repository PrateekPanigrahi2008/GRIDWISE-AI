import {
  Activity,
  Database,
  Gauge,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { PageHeader, PlaceholderPanel } from "../components/PageHeader";
import { Card } from "../components/ui/Card";
import { StatCard } from "../components/ui/StatCard";
import { Badge } from "../components/ui/Badge";
import { useBackendStatus } from "../lib/useBackendStatus";

export default function OverviewPage() {
  const status = useBackendStatus();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Executive dashboard"
        title="Distribution grid intelligence at a glance"
        description="Fleet-wide solar generation, 90-minute forecasting and feeder-level screening for a simulated 100-installation, three-feeder network."
        actions={
          <Badge tone="amber" dot>
            Simulated data
          </Badge>
        }
      />

      {/* Metric rail — structural placeholders until Module 3.2 wires data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Installed capacity"
          value="— kW"
          delta="Awaiting /api/overview"
          icon={<Zap size={16} />}
          accent
        />
        <StatCard
          label="Latest generation"
          value="— kW"
          delta="Latest simulated step"
          icon={<Sun size={16} />}
        />
        <StatCard
          label="90-min forecast"
          value="— kW"
          delta="HistGradientBoosting model"
          icon={<Gauge size={16} />}
        />
        <StatCard
          label="Grid risk status"
          value="—"
          delta="Illustrative screening"
          icon={<ShieldCheck size={16} />}
        />
      </div>

      <PlaceholderPanel
        module="Module 3.2 · Data wiring"
        points={[
          "Capacity, generation and forecast KPI tiles from the live API",
          "Generation and load history chart (last 48 hours)",
          "Per-feeder snapshot table with risk classification",
          "Fleet composition and capacity distribution",
        ]}
        endpoints={[{ method: "GET", path: "/api/overview" }]}
      />

      {/* System status — live from /api/health */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          title="Backend connection"
          subtitle="Live status of the FastAPI service"
          className="lg:col-span-2"
        >
          <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-faint">
                Status
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span
                  className={
                    "h-2 w-2 rounded-full " +
                    (status.state === "online"
                      ? "bg-mint-400"
                      : status.state === "checking"
                        ? "animate-pulse bg-amber-400"
                        : "bg-rose-400")
                  }
                />
                <span className="text-sm font-medium text-text">
                  {status.state === "online"
                    ? "Connected"
                    : status.state === "checking"
                      ? "Checking…"
                      : "Unreachable"}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-faint">
                Service
              </div>
              <div className="mt-1.5 font-mono text-sm text-text">
                {status.state === "online" ? status.info.service : "—"}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-faint">
                API version
              </div>
              <div className="mt-1.5 font-mono text-sm text-text">
                {status.state === "online" ? `v${status.info.version}` : "—"}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-faint">
                Endpoint
              </div>
              <div className="mt-1.5 font-mono text-sm text-muted">/api/health</div>
            </div>
          </div>
          {status.state === "offline" && (
            <p className="mt-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-xs text-rose-400">
              {status.error} — start the backend with{" "}
              <code className="font-mono">uvicorn app.main:app --port 8000</code>
            </p>
          )}
        </Card>

        <Card title="Platform" subtitle="This build">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-muted">
                <Database size={14} className="text-faint" /> Dataset
              </dt>
              <dd className="text-text">Seeded synthetic · 30 days</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-muted">
                <Activity size={14} className="text-faint" /> Resolution
              </dt>
              <dd className="text-text">15-minute</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-muted">
                <ShieldCheck size={14} className="text-faint" /> Frontend
              </dt>
              <dd className="font-mono text-text">Module 3.1</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
