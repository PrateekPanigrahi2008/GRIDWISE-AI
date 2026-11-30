"""Typed request/response schemas for the GRIDWISE API.

All numeric values are JSON-safe (floats, no numpy types, no NaN —
NaN is mapped to None before serialisation by the service layer).
"""

from __future__ import annotations

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Shared
# ---------------------------------------------------------------------------

class MetaInfo(BaseModel):
    """Dataset metadata — preserves the simulated-data disclaimers."""
    n_installations: int
    feeders: list[str]
    total_capacity_kw: float
    interval_min: int
    data_label: str
    location_note: str


class TimeseriesPoint(BaseModel):
    timestamp: str
    pv_kw: float
    ghi_wm2: float
    cloud_cover_sim: float
    temp_air_c: float


class FeederSnapshotRow(BaseModel):
    feeder: str
    pv_kw: float
    load_kw: float
    net_kw: float
    rating_kw: float
    export_limit_kw: float
    est_export_kw: float
    reverse_flow: bool
    voltage_screen_flagged: bool
    risk_class: str


# ---------------------------------------------------------------------------
# GET /api/overview
# ---------------------------------------------------------------------------

class FleetCompositionRow(BaseModel):
    customer_type: str
    installations: int
    capacity_kw: float


class LatestDatasetStep(BaseModel):
    """Newest row of the simulated timeline — NOT live telemetry."""
    timestamp: str
    ghi_clear_wm2: float
    is_daytime: bool


class OverviewResponse(BaseModel):
    latest_dataset_step: LatestDatasetStep
    installed_capacity_kw: float
    current_pv_kw: float
    current_capacity_pct: float
    forecast_avg_kw: float
    forecast_delta_kw: float
    n_installations: int
    n_feeders: int
    grid_risk_status: str
    feeders_high_risk: int
    feeders_moderate_risk: int
    fleet_composition: list[FleetCompositionRow]
    capacity_by_feeder: dict[str, float]
    feeder_snapshot: list[FeederSnapshotRow]
    history: list[TimeseriesPoint]
    meta: MetaInfo
    disclaimer: str


# ---------------------------------------------------------------------------
# GET /api/forecast
# ---------------------------------------------------------------------------

class BaselineMae(BaseModel):
    name: str
    mae_kw: float


class ForecastPoint(BaseModel):
    timestamp: str
    prediction_kw: float


class HistoryPoint(BaseModel):
    timestamp: str
    pv_kw: float


class ForecastResponse(BaseModel):
    mae_kw: float
    rmse_kw: float
    mape_daylight_pct: float | None
    skill_vs_persistence: float | None
    n_train: int
    n_test: int
    baselines: list[BaselineMae]
    forecast: list[ForecastPoint]
    history: list[HistoryPoint]
    meta: MetaInfo
    assumption_note: str


# ---------------------------------------------------------------------------
# POST /api/cloud-simulate
# ---------------------------------------------------------------------------

class CloudSimulateRequest(BaseModel):
    cloud_cover: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Simulated cloud cover, 0.0 = clear sky, 1.0 = overcast",
        examples=[0.5],
    )
    day: str | None = Field(
        default=None,
        description="Simulation day, e.g. '2026-01-10'. "
                    "Defaults to the peak-solar day.",
    )
    time: str | None = Field(
        default=None,
        description="Simulation time 'HH:MM' (15-min steps within `day`). "
                    "Defaults to the peak-solar time of that day.",
    )


class CloudImpact(BaseModel):
    timestamp: str
    ts_index: int
    is_daytime: bool
    ghi_clear_wm2: float
    ghi_sim_wm2: float
    pv_now_kw: float
    pv_sim_kw: float
    change_kw: float
    change_pct: float | None
    ramp_kw_per_min: float
    cloud_cover: float


class CloudSimulateResponse(BaseModel):
    impact: CloudImpact
    forecast_baseline_kw: list[float]
    forecast_cloud_kw: list[float]
    forecast_timestamps: list[str]
    history: list[TimeseriesPoint]
    feeder_snapshot: list[FeederSnapshotRow]
    warning: str | None = None
    meta: MetaInfo


# ---------------------------------------------------------------------------
# GET /api/feeders
# ---------------------------------------------------------------------------

class FeederHistorySeries(BaseModel):
    feeder: str
    timestamps: list[str]
    pv_kw: list[float]
    load_kw: list[float]
    ramp_kw_per_min: list[float]
    max_abs_ramp_kw_per_min: float


class FeedersResponse(BaseModel):
    cloud_cover: float | None
    snapshot: list[FeederSnapshotRow]
    history_window_hours: int
    history: list[FeederHistorySeries]
    meta: MetaInfo
    disclaimer: str


# ---------------------------------------------------------------------------
# POST /api/intervention
# ---------------------------------------------------------------------------

class InterventionRequest(BaseModel):
    feeder: str = Field(..., examples=["FDR-01"])
    cap_kw: float | None = Field(
        default=None,
        ge=0.0,
        description="Export cap in kW. Defaults to 40% of feeder rating "
                    "(the documented baseline policy).",
    )
    stress_test: bool = Field(
        default=False,
        description="Run the synthetic high-penetration stress-test "
                    "(PV x3, daytime load at 55% — SIMULATED scenario).",
    )


class InterventionComparison(BaseModel):
    energy_accepted_A_kwh: float
    energy_accepted_B_kwh: float
    energy_curtailed_kwh: float
    export_energy_A_kwh: float
    export_energy_B_kwh: float
    export_reduction_pct: float
    solar_utilisation_B_pct: float


class ReplayPoint(BaseModel):
    timestamp: str
    pv_baseline_kw: float
    pv_accepted_kw: float
    pv_curtailed_kw: float
    load_kw: float


class DailyCurtailmentPoint(BaseModel):
    date: str
    curtailed_kwh: float


class InterventionResponse(BaseModel):
    feeder: str
    cap_kw: float
    stress_test: bool
    rating_kw: float
    comparison: InterventionComparison
    replay: list[ReplayPoint]
    daily_curtailment: list[DailyCurtailmentPoint]
    disclaimer: str


class ErrorResponse(BaseModel):
    detail: str
