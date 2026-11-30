import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import type { LocationState } from "./lib/nav";
import { cn } from "./lib/utils";

/** Route meta resolved from the URL — keeps pages free of chrome logic. */
const ROUTE_META: Record<string, { title: string; subtitle: string; location: LocationState }> = {
  "/": {
    title: "Executive Overview",
    subtitle: "Fleet-wide generation, forecast and grid-risk status",
    location: "overview",
  },
  "/forecasting": {
    title: "Solar Forecasting",
    subtitle: "Machine-learning generation forecast with honest hold-out metrics",
    location: "forecasting",
  },
  "/cloud-simulator": {
    title: "Cloud Simulator",
    subtitle: "Drag the sky — see generation collapse, ramp and feeder risk respond",
    location: "cloud",
  },
  "/feeders": {
    title: "Feeder Monitoring",
    subtitle: "Per-feeder PV, load, net balance and reverse-flow screening",
    location: "feeders",
  },
  "/intervention": {
    title: "Intervention Replay",
    subtitle: "Counterfactual export-cap policy vs baseline, simulated",
    location: "intervention",
  },
  "/settings": {
    title: "Settings",
    subtitle: "Workspace preferences and data-source configuration",
    location: "overview",
  },
};

export function AppLayout() {
  const { pathname } = useLocation();
  const meta = ROUTE_META[pathname] ?? {
    title: "GRIDWISE AI",
    subtitle: "",
    location: undefined,
  };
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-ink-950">
      {/* Desktop sidebar */}
      <div className="sticky top-0 hidden h-screen shrink-0 lg:block">
        <Sidebar />
      </div>

      {/* Mobile drawer */}
      <div
        className={cn(
          "fixed inset-0 z-40 lg:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!mobileOpen}
      >
        <div
          className={cn(
            "absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity",
            mobileOpen ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setMobileOpen(false)}
        />
        <div
          className={cn(
            "absolute inset-y-0 left-0 transition-transform duration-200",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </div>
      </div>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={meta.title}
          subtitle={meta.subtitle}
          location={meta.location}
          onOpenSidebar={() => setMobileOpen(true)}
        />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-5 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
        <footer className="border-t border-line-soft px-5 py-4 text-[11px] text-faint lg:px-8">
          GRIDWISE AI · Cloud-Aware Predictive Distribution Grid Intelligence ·
          All datasets are simulated for demonstration.
        </footer>
      </div>
    </div>
  );
}
