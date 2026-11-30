import { CloudSun, Menu, RadioTower } from "lucide-react";
import { Badge } from "./ui/Badge";
import { useBackendStatus } from "../lib/useBackendStatus";
import type { LocationState } from "../lib/nav";
import { LOCATION_LABELS } from "../lib/nav";

interface TopbarProps {
  title: string;
  subtitle?: string;
  location?: LocationState;
  onOpenSidebar: () => void;
}

export function Topbar({ title, subtitle, location, onOpenSidebar }: TopbarProps) {
  const status = useBackendStatus();

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-ink-950/80 backdrop-blur-md">
      <div className="flex h-16 items-center gap-4 px-5 lg:px-8">
        {/* Mobile menu */}
        <button
          onClick={onOpenSidebar}
          className="rounded-lg p-2 text-muted hover:bg-ink-800 hover:text-text lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-text">
              {title}
            </h1>
            {location && (
              <Badge tone="sky" dot>
                {LOCATION_LABELS[location]}
              </Badge>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-muted">{subtitle}</p>
          )}
        </div>

        {/* Right cluster */}
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <CloudSun size={14} className="text-faint" />
            <span className="text-xs text-muted">Bhubaneswar-like · 20.3°N</span>
          </div>

          <div
            className="flex items-center gap-2 rounded-full border border-line bg-ink-850 px-3 py-1.5"
            title={
              status.state === "offline" ? `API error: ${status.error}` : "FastAPI backend"
            }
          >
            <RadioTower
              size={13}
              className={
                status.state === "online"
                  ? "text-mint-400"
                  : status.state === "checking"
                    ? "text-amber-400"
                    : "text-rose-400"
              }
            />
            <span
              className={
                "text-[11px] font-medium " +
                (status.state === "online"
                  ? "text-mint-300"
                  : status.state === "checking"
                    ? "text-amber-400"
                    : "text-rose-400")
              }
            >
              {status.state === "online"
                ? "API Connected"
                : status.state === "checking"
                  ? "Connecting"
                  : "API Offline"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
