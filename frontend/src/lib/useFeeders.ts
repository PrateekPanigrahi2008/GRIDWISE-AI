import { useCallback, useEffect, useRef, useState } from "react";
import { api, type FeedersResponse } from "./api";

export type FeedersState =
  | { phase: "loading" }
  | { phase: "ready"; data: FeedersResponse; updatedAt: number }
  | { phase: "error"; error: string };

const REFRESH_MS = 60_000;

/**
 * Polls GET /api/feeders every 60s.
 *
 * Same contract as useOverview/useForecast: a manual refresh restarts the
 * schedule so the two never overlap, a failed background poll keeps the last
 * good payload on screen, and nothing is written to state after unmount.
 */
export function useFeeders(): FeedersState & {
  refresh: () => void;
  refreshing: boolean;
  refreshError: string | null;
} {
  const [state, setState] = useState<FeedersState>({ phase: "loading" });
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
      const data = await api.feeders();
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
