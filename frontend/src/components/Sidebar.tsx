import { NavLink } from "react-router-dom";
import {
  Activity,
  CloudSun,
  GitCompareArrows,
  LayoutDashboard,
  Settings,
  Sun,
  Zap,
} from "lucide-react";
import { cn } from "../lib/utils";
import { useBackendStatus } from "../lib/useBackendStatus";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/forecasting", label: "Solar Forecasting", icon: Sun },
  { to: "/cloud-simulator", label: "Cloud Simulator", icon: CloudSun },
  { to: "/feeders", label: "Feeder Monitoring", icon: Activity },
  { to: "/intervention", label: "Intervention Replay", icon: GitCompareArrows },
] as const;

const SETTINGS = { to: "/settings", label: "Settings", icon: Settings };

function NavItem({
  to,
  label,
  icon: Icon,
  end,
}: {
  to: string;
  label: string;
  icon: typeof Zap;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm",
          "transition-colors duration-150",
          isActive
            ? "bg-mint-500/10 text-mint-300 shadow-[inset_0_0_0_1px] shadow-mint-500/20"
            : "text-muted hover:bg-ink-750 hover:text-text",
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            size={17}
            strokeWidth={2}
            className={cn(
              "shrink-0 transition-colors",
              isActive ? "text-mint-400" : "text-faint group-hover:text-muted",
            )}
          />
          <span className="font-medium">{label}</span>
        </>
      )}
    </NavLink>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const status = useBackendStatus();

  return (
    <aside className="flex h-full w-64 flex-col border-r border-line bg-ink-900">
      {/* Brand */}
      <div className="bg-grid border-b border-line-soft px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="glow-mint flex h-10 w-10 items-center justify-center rounded-xl bg-mint-900">
            <Zap size={20} className="text-mint-400" strokeWidth={2.25} />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-text">
              GRIDWISE <span className="text-gradient-mint">AI</span>
            </div>
            <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-faint">
              Grid Intelligence
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">
          Platform
        </div>
        <div className="space-y-1">
          {NAV.map((item) => (
            <div key={item.to} onClick={onNavigate}>
              <NavItem {...item} />
            </div>
          ))}
        </div>

        <div className="mb-2 mt-6 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">
          System
        </div>
        <div onClick={onNavigate}>
          <NavItem {...SETTINGS} />
        </div>
      </nav>

      {/* Footer: simulated-data notice + backend status */}
      <div className="space-y-3 border-t border-line-soft px-4 py-4">
        <div className="flex items-center gap-2 text-[11px] text-faint">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              status.state === "online" && "bg-mint-400",
              status.state === "checking" && "bg-amber-400 animate-pulse",
              status.state === "offline" && "bg-rose-400",
            )}
          />
          {status.state === "online" && (
            <span>
              Backend online
              <span className="text-faint"> · v{status.info.version}</span>
            </span>
          )}
          {status.state === "checking" && <span>Connecting…</span>}
          {status.state === "offline" && (
            <span className="text-rose-400">Backend offline</span>
          )}
        </div>
        <p className="text-[10px] leading-relaxed text-faint">
          ⚠ All data SIMULATED — engineering assumptions, not real
          measurements.
        </p>
      </div>
    </aside>
  );
}
