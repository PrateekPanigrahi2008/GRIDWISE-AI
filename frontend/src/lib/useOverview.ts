import { useCallback, useEffect, useRef, useState } from "react";
import { api, type OverviewResponse } from "./api";

export type OverviewState =
  | { phase: "loading" }
  | { phase: "ready"; data: OverviewResponse; updatedAt: number }
  | { phase: "error"; error: string };

const REFRESH_MS = 60_000;

/**
 * Polls GET /api/overview every 60s.
 *
 * - a manual `refresh` restarts the schedule, so the two never overlap;
 * - a failed background poll keeps the last good payload on screen and
 *   exposes `refreshError` rather than blanking the dashboard;
 * - nothing is written to state after unmount, and the timer is cleared.
 */
export function useOverview(): OverviewState & {
  refresh: () => void;
  refreshing: boolean;
  refreshError: string | null;
} {
  const [state, setState] = useState<OverviewState>({ phase: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const mounted = useRef(true);
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async (isRefresh: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (isRefresh && mounted.current) setRefreshing(true);
    try {
      const data = await api.overview();
      if (!mounted.current) return;
      setState({ phase: "ready", data, updatedAt: Date.now() });
      setRefreshError(null);
    } catch (err) {
      if (!mounted.current) return;
      setState((prev) =>
        prev.phase === "ready" ? prev : { phase: "error", error: toMessage(err) },
      );
      setRefreshError(toMessage(err));
    } finally {
      inFlight.current = false;
      if (mounted.current) setRefreshing(false);
    }
  }, []);

  const schedule = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => load(true), REFRESH_MS);
  }, [load]);

  useEffect(() => {
    mounted.current = true;
    load(false);
    schedule();
    return () => {
      mounted.current = false;
      if (timer.current) clearInterval(timer.current);
    };
  }, [load, schedule]);

  const refresh = useCallback(() => {
    schedule();
    void load(true);
  }, [load, schedule]);

  return { ...state, refresh, refreshing, refreshError };
}

function toMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Request failed";
}
