import { useState } from "react";
import { Check, Palette, Server, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { useBackendStatus } from "../lib/useBackendStatus";

export default function SettingsPage() {
  const status = useBackendStatus();
  const [apiBase, setApiBase] = useState("/api");
  const [pollSecs, setPollSecs] = useState("15");
  const [saved, setSaved] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Environment and interface preferences for this demonstration workspace. Changes are local to the session."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="Data source"
          subtitle="Where the frontend reads grid intelligence from"
          action={<Server size={16} className="text-faint" />}
        >
          <div className="space-y-4">
            <Input
              label="API base path"
              value={apiBase}
              onChange={(e) => setApiBase(e.target.value)}
              hint="Proxied by Vite to the FastAPI backend in development."
            />
            <div className="flex items-center justify-between rounded-xl border border-line bg-ink-900 px-3 py-2.5">
              <div className="text-xs text-muted">
                Backend health
                <div className="font-mono text-[11px] text-faint">/api/health</div>
              </div>
              {status.state === "online" ? (
                <Badge tone="mint" dot>
                  v{status.info.version}
                </Badge>
              ) : status.state === "checking" ? (
                <Badge tone="amber" dot>
                  Checking
                </Badge>
              ) : (
                <Badge tone="rose" dot>
                  Offline
                </Badge>
              )}
            </div>
          </div>
        </Card>

        <Card
          title="Interface"
          subtitle="Presentation preferences"
          action={<Palette size={16} className="text-faint" />}
        >
          <div className="space-y-4">
            <Input
              label="Status poll interval (seconds)"
              type="number"
              min={5}
              step={5}
              value={pollSecs}
              onChange={(e) => setPollSecs(e.target.value)}
            />
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted">
                Theme
              </span>
              <div className="flex gap-2">
                <span className="flex items-center gap-2 rounded-lg border border-mint-500/40 bg-mint-500/10 px-3 py-1.5 text-xs text-mint-300">
                  <Check size={13} /> Dark — Grid Console
                </span>
                <span className="rounded-lg border border-line px-3 py-1.5 text-xs text-faint opacity-60">
                  Light (planned)
                </span>
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted">
                Accent
              </span>
              <div className="flex items-center gap-2">
                {["bg-mint-400", "bg-sky-400", "bg-amber-400"].map((c, i) => (
                  <span
                    key={c}
                    className={`h-6 w-6 rounded-full ${c} ${
                      i === 0 ? "ring-2 ring-offset-2 ring-offset-ink-850 ring-mint-400/60" : ""
                    }`}
                  />
                ))}
                <span className="ml-1 text-[11px] text-faint">
                  Electric green (active)
                </span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card
        title="Advanced"
        subtitle="Simulation and model parameters are fixed per build"
        action={<SlidersHorizontal size={16} className="text-faint" />}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ["Dataset seed", "42", "Deterministic synthetic generation"],
            ["Timeline", "30 days · 15-min", "2,880 simulated steps"],
            ["Forecast horizon", "6 × 15-min", "90 minutes ahead"],
          ].map(([k, v, note]) => (
            <div key={k} className="rounded-xl border border-line bg-ink-900 p-3.5">
              <div className="text-[11px] uppercase tracking-[0.14em] text-faint">
                {k}
              </div>
              <div className="mt-1.5 font-mono text-sm text-text">{v}</div>
              <div className="mt-1 text-[11px] text-faint">{note}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line-soft pt-4">
          <span className="text-[11px] text-faint">
            Preferences persist for this session only — no account required.
          </span>
          <Button
            size="sm"
            variant={saved ? "secondary" : "primary"}
            icon={saved ? <Check size={14} /> : undefined}
            onClick={() => {
              setSaved(true);
              setTimeout(() => setSaved(false), 1600);
            }}
          >
            {saved ? "Saved" : "Save preferences"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
