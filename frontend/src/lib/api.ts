/**
 * Typed API client for the GRIDWISE AI FastAPI backend.
 *
 * Base URL is `/api` (Vite proxies to http://127.0.0.1:8000 in dev).
 * Set VITE_API_BASE to override for a different deployment.
 */

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, detail: unknown) {
    super(typeof detail === "string" ? detail : `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const { json, ...rest } = init ?? {};
  const headers = new Headers(rest.headers);
  if (json !== undefined) headers.set("Content-Type", "application/json");

  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });

  if (!res.ok) {
    let detail: unknown = res.statusText;
    try {
      const body = await res.json();
      detail = body?.detail ?? body;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/* ------------------------------------------------------------------ */
/* Response types — mirror backend/app/schemas.py                      */
/* ------------------------------------------------------------------ */

export interface MetaInfo {
  n_installations: number;
  feeders: string[];
  total_capacity_kw: number;
  interval_min: number;
  data_label: string;
  location_note: string;
}

export interface FeederSnapshotRow {
  feeder: string;
  pv_kw: number;
  load_kw: number;
  net_kw: number;
  rating_kw: number;
  export_limit_kw: number;
  est_export_kw: number;
  reverse_flow: boolean;
  voltage_screen_flagged: boolean;
  risk_class: "LOW" | "MODERATE" | "HIGH";
}

export interface TimeseriesPoint {
  timestamp: string;
  pv_kw: number;
  ghi_wm2: number;
  cloud_cover_sim: number;
  temp_air_c: number;
}

export interface OverviewResponse {
  latest_dataset_step: {
    timestamp: string;
    ghi_clear_wm2: number;
    is_daytime: boolean;
  };
  installed_capacity_kw: number;
  current_pv_kw: number;
  current_capacity_pct: number;
  forecast_avg_kw: number;
  forecast_delta_kw: number;
  n_installations: number;
  n_feeders: number;
  grid_risk_status: "LOW" | "MODERATE" | "HIGH";
  feeders_high_risk: number;
  feeders_moderate_risk: number;
  fleet_composition: {
    customer_type: string;
    installations: number;
    capacity_kw: number;
  }[];
  capacity_by_feeder: Record<string, number>;
  feeder_snapshot: FeederSnapshotRow[];
  history: TimeseriesPoint[];
  meta: MetaInfo;
  disclaimer: string;
}

export interface ForecastResponse {
  mae_kw: number;
  rmse_kw: number;
  mape_daylight_pct: number | null;
  skill_vs_persistence: number | null;
  n_train: number;
  n_test: number;
  baselines: { name: string; mae_kw: number }[];
  forecast: { timestamp: string; prediction_kw: number }[];
  history: { timestamp: string; pv_kw: number }[];
  meta: MetaInfo;
  assumption_note: string;
}

export interface CloudSimulateRequest {
  cloud_cover: number;
  day?: string | null;
  time?: string | null;
}

export interface CloudSimulateResponse {
  impact: {
    timestamp: string;
    ts_index: number;
    is_daytime: boolean;
    ghi_clear_wm2: number;
    ghi_sim_wm2: number;
    pv_now_kw: number;
    pv_sim_kw: number;
    change_kw: number;
    change_pct: number | null;
    ramp_kw_per_min: number;
    cloud_cover: number;
  };
  forecast_baseline_kw: number[];
  forecast_cloud_kw: number[];
  forecast_timestamps: string[];
  history: TimeseriesPoint[];
  feeder_snapshot: FeederSnapshotRow[];
  warning: string | null;
  meta: MetaInfo;
}

export interface FeedersResponse {
  cloud_cover: number | null;
  snapshot: FeederSnapshotRow[];
  history_window_hours: number;
  history: {
    feeder: string;
    timestamps: string[];
    pv_kw: number[];
    load_kw: number[];
    ramp_kw_per_min: number[];
    max_abs_ramp_kw_per_min: number;
  }[];
  meta: MetaInfo;
  disclaimer: string;
}

export interface InterventionRequest {
  feeder: string;
  cap_kw?: number | null;
  stress_test?: boolean;
}

export interface InterventionResponse {
  feeder: string;
  cap_kw: number;
  stress_test: boolean;
  rating_kw: number;
  comparison: {
    energy_accepted_A_kwh: number;
    energy_accepted_B_kwh: number;
    energy_curtailed_kwh: number;
    export_energy_A_kwh: number;
    export_energy_B_kwh: number;
    export_reduction_pct: number;
    solar_utilisation_B_pct: number;
  };
  replay: {
    timestamp: string;
    pv_baseline_kw: number;
    pv_accepted_kw: number;
    pv_curtailed_kw: number;
    load_kw: number;
  }[];
  daily_curtailment: { date: string; curtailed_kwh: number }[];
  disclaimer: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

/* ------------------------------------------------------------------ */
/* Endpoint wrappers                                                   */
/* ------------------------------------------------------------------ */

export const api = {
  health: () => request<HealthResponse>("/health"),

  overview: () => request<OverviewResponse>("/overview"),

  forecast: () => request<ForecastResponse>("/forecast"),

  cloudSimulate: (body: CloudSimulateRequest) =>
    request<CloudSimulateResponse>("/cloud-simulate", {
      method: "POST",
      json: body,
    }),

  feeders: (cloudCover?: number) =>
    request<FeedersResponse>(
      cloudCover === undefined
        ? "/feeders"
        : `/feeders?cloud_cover=${encodeURIComponent(cloudCover)}`,
    ),

  intervention: (body: InterventionRequest) =>
    request<InterventionResponse>("/intervention", {
      method: "POST",
      json: body,
    }),
};
