import { useCallback, useEffect, useRef, useState } from "react";
import { api, type CloudSimulateResponse } from "./api";

export interface CloudParams {
  /** 0..1 — mirrors CloudSimulateRequest.cloud_cover exactly. */
  cover: number;
  /** "YYYY-MM-DD" or null for the backend's peak-solar default. */
  day: string | null;
  /** "HH:MM" on the 15-minute grid, or null for the backend default. */
  time: string | null;
}

export const DEFAULT_PARAMS: CloudParams = {
  cover: 0.5,
  day: null,
  time: null,
};

export type CloudState =
  | { phase: "loading" }
  | {
      phase: "ready";
      data: CloudSimulateResponse;
      params: CloudParams;
      updatedAt: number;
    }
  | { phase: "error"; error: string };

/**
 * Imperative runner for POST /api/cloud-simulate.
 *
 * The page owns the draft control values and decides when to fire; this hook
 * guarantees the last successful payload survives a failed request, discards
 * responses from superseded requests, and never writes state after unmount.
 */
export function useCloudSimulation(): {
  state: CloudState;
  run: (params: CloudParams, force?: boolean) => Promise<void>;
  running: boolean;
  error: string | null;
  /** Dataset steps observed on the first successful response. */
  moments: string[];
} {
  const [state, setState] = useState<CloudState>({ phase: "loading" });
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moments, setMoments] = useState<string[]>([]);

  const mounted = useRef(true);
  const seq = useRef(0);
  const inFlight = useRef<string | null>(null);
  const lastKey = useRef<string | null>(null);
  const lastError = useRef<string | null>(null);

  const run = useCallback(async (params: CloudParams, force = false) => {
    const key = paramsKey(params);

    if (!force) {
      // Same inputs already produced the visible result — nothing to do.
      if (key === lastKey.current && lastError.current === null) return;
      // An identical request is already on the wire.
      if (inFlight.current === key) return;
    }

    inFlight.current = key;
    lastKey.current = key;
    const ticket = ++seq.current;

    setRunning(true);
    try {
      const data = await api.cloudSimulate({
        cloud_cover: params.cover,
        day: params.day,
        time: params.time,
      });
      if (!mounted.current || ticket !== seq.current) return;

      setState({ phase: "ready", data, params, updatedAt: Date.now() });
      setError(null);
      lastError.current = null;
      setMoments((prev) =>
        prev.length ? prev : data.history.map((h) => h.timestamp),
      );
    } catch (err) {
      if (!mounted.current || ticket !== seq.current) return;
      const message = toMessage(err);
      setState((prev) =>
        prev.phase === "ready" ? prev : { phase: "error", error: message },
      );
      setError(message);
      lastError.current = message;
    } finally {
      if (inFlight.current === key) inFlight.current = null;
      if (mounted.current && ticket === seq.current) setRunning(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void run(DEFAULT_PARAMS, true);
    return () => {
      mounted.current = false;
    };
  }, [run]);

  return { state, run, running, error, moments };
}

export function paramsKey(p: CloudParams): string {
  return `${p.cover}|${p.day ?? ""}|${p.time ?? ""}`;
}

function toMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Request failed";
}
