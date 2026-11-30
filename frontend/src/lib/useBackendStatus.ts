import { useEffect, useState } from "react";
import { api, type HealthResponse } from "./api";

export type ConnectionStatus =
  | { state: "checking" }
  | { state: "online"; info: HealthResponse }
  | { state: "offline"; error: string };

/** Polls /api/health to expose backend connectivity app-wide. */
export function useBackendStatus(): ConnectionStatus {
  const [status, setStatus] = useState<ConnectionStatus>({ state: "checking" });

  useEffect(() => {
    let alive = true;

    const check = async () => {
      try {
        const info = await api.health();
        if (alive) setStatus({ state: "online", info });
      } catch (err) {
        if (alive)
          setStatus({
            state: "offline",
            error: err instanceof Error ? err.message : "Unreachable",
          });
      }
    };

    check();
    const timer = setInterval(check, 15_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  return status;
}
