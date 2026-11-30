"""Service layer: thin orchestration over the existing `src/` simulation modules.

No simulation logic lives here — every number comes from `src/`.
Responsibilities of this layer only:
  - hold the loaded dataset + trained forecaster (loaded once at startup,
    equivalent to the Streamlit `st.cache_resource` singleton);
  - call `src/` functions and convert pandas/numpy results into
    JSON-safe plain Python types matching `app/schemas.py`.
"""

from __future__ import annotations

import datetime
import math
from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from src.cloud_simulator import (
    available_days,
    dataset_row_index,
    day_timestamps,
    peak_solar_index,
    simulate_cloud_forecast,
    simulate_cloud_impact,
)
from src.data_generator import FEEDERS, INTERVAL_MIN, load_dataset
from src.feeder_engine import (
    FEEDER_RATING_KW,
    current_feeder_state,
    feeder_ramp_series,
)
from src.forecasting import FORECAST_STEPS, SolarForecaster
from src.intervention import (
    compare_scenarios,
    curtailment_profile,
    export_cap_scenario,
    export_cap_scenario_stress,
)

# Baseline export-cap policy: 40% of feeder rating (documented assumption).
EXPORT_LIMIT_FRAC = 0.40

HISTORY_WINDOW_HOURS = 48
FEEDER_HISTORY_WINDOW_HOURS = 24
REPLAY_WINDOW_DAYS = 7

DISCLAIMER = (
    "All data is SIMULATED (engineering assumptions, seed 42). Voltage-risk "
    "screening is an illustrative heuristic, not an actual voltage "
    "prediction. Intervention replay simulates a policy, it is not a live "
    "grid-control action."
)

FORECAST_ASSUMPTION_NOTE = (
    "HistGradientBoosting on simulated weather features. Future weather is "
    "assumed known (perfect-NWP assumption). Chronological 80/20 split; "
    "1-step-ahead protocol on the held-out final 20% of the timeline."
)

_RISK_ORDER = ("HIGH", "MODERATE", "LOW")


class NotFoundError(ValueError):
    """Requested day/time/feeder does not exist in the dataset."""


def _f(value) -> float:
    """numpy/pandas scalar -> plain float."""
    return float(value)


def _safe(value) -> float | None:
    """float with NaN/inf mapped to None (JSON has no NaN)."""
    x = _f(value)
    return None if math.isnan(x) or math.isinf(x) else x


@dataclass
class AppState:
    """Loaded once at application startup (mirrors the Streamlit cache)."""
    df: pd.DataFrame = field(init=False)
    installations: pd.DataFrame = field(init=False)
    meta: dict = field(init=False)
    total_capacity_kw: float = field(init=False)
    forecaster: SolarForecaster = field(init=False)
    # Info about the last step of the simulated timeline, exposed so the
    # API can label snapshot values as "latest simulated step" rather
    # than implying live real-time telemetry.
    latest_timestamp: str = field(init=False)

    def load(self) -> None:
        data = load_dataset(seed=42)
        self.df = data["timeseries"]
        self.installations = data["installations"]
        self.meta = data["meta"]
        self.total_capacity_kw = _f(self.meta["total_capacity_kw"])
        self.latest_timestamp = self._ts_json(self.df["timestamp"].iloc[-1])

        # Same seed/training protocol as the Streamlit app: identical numbers.
        fc = SolarForecaster(seed=42)
        fc.evaluate_holdout(self.df, self.total_capacity_kw)
        self.forecaster = fc

    def latest_step_info(self) -> dict:
        """Description of the newest row in the simulated dataset."""
        last = self.df.iloc[-1]
        return {
            "timestamp": self.latest_timestamp,
            "ghi_clear_wm2": _f(last["ghi_clear_wm2"]),
            "is_daytime": bool(_f(last["ghi_clear_wm2"]) > 5.0),
        }

    # -- helpers shared by several endpoints -------------------------------

    def feeder_snapshot_rows(self, cloud_cover: float | None) -> list[dict]:
        snap = current_feeder_state(self.df, cloud_cover)
        return [
            {
                "feeder": row["Feeder"],
                "pv_kw": _f(row["PV generation (kW)"]),
                "load_kw": _f(row["Estimated load (kW)"]),
                "net_kw": _f(row["Net balance (kW)"]),
                "rating_kw": _f(row["Feeder rating (kW, assumed)"]),
                "export_limit_kw": _f(row["Export limit (kW, assumed)"]),
                "est_export_kw": _f(row["Est. export (kW)"]),
                "reverse_flow": row["Reverse power flow"] == "YES",
                "voltage_screen_flagged":
                    row["Voltage-risk screening"] != "clear",
                "risk_class": row["Risk class"],
            }
            for _, row in snap.iterrows()
        ]

    def _resolve_ts_index(self, day: str | None, time: str | None) -> int:
        """Dataset row index for an optional day+time selection.

        Defaults to the peak-solar step (same default the Streamlit
        Cloud Simulator page uses).
        """
        if day is None:
            return peak_solar_index(self.df)
        # Normalise to a date: src's day_timestamps filters against a
        # <class 'datetime.date'> column, so the raw string yields no rows.
        day_date = datetime.date.fromisoformat(day)
        day_ts = day_timestamps(self.df, day_date)
        if time is None:
            idx = peak_solar_index(self.df, day=day)
        else:
            target = next((t for t in day_ts
                           if t.strftime("%H:%M") == time), None)
            if target is None:
                raise NotFoundError(
                    f"Time '{time}' not a valid 15-min step of day {day}")
            idx = dataset_row_index(self.df, target)
        return idx

    def _ts_json(self, ts) -> str:
        return pd.Timestamp(ts).isoformat()


# ---------------------------------------------------------------------------
# Endpoint services
# ---------------------------------------------------------------------------

def get_overview(state: AppState) -> dict:
    df, cap = state.df, state.total_capacity_kw

    current_pv = _f(df["pv_kw"].iloc[-1])
    fc_next = state.forecaster.forecast_next(df)
    horizon_avg = _f(np.mean(fc_next.predictions_kw))

    snap_rows = state.feeder_snapshot_rows(cloud_cover=None)
    n_high = sum(1 for r in snap_rows if r["risk_class"] == "HIGH")
    n_mod = sum(1 for r in snap_rows if r["risk_class"] == "MODERATE")
    grid_risk = "HIGH" if n_high else ("MODERATE" if n_mod else "LOW")

    comp = (
        state.installations.groupby("customer_type")["capacity_kw"]
        .agg(["count", "sum"])
    )
    fleet = [
        {
            "customer_type": ctype,
            "installations": int(row["count"]),
            "capacity_kw": round(_f(row["sum"]), 1),
        }
        for ctype, row in comp.iterrows()
    ]

    cap_by_feeder = state.installations.groupby("feeder")["capacity_kw"].sum()
    cap_map = {feeder: round(_f(cap_by_feeder.get(feeder, 0.0)), 1)
               for feeder in FEEDERS}

    window = df.tail(HISTORY_WINDOW_HOURS * (60 // INTERVAL_MIN))
    history = [
        {
            "timestamp": state._ts_json(r.timestamp),
            "pv_kw": _f(r.pv_kw),
            "ghi_wm2": _f(r.ghi_wm2),
            "cloud_cover_sim": _f(r.cloud_cover_sim),
            "temp_air_c": _f(r.temp_air_c),
        }
        for r in window.itertuples(index=False)
    ]

    return {
        "latest_dataset_step": state.latest_step_info(),
        "installed_capacity_kw": round(cap, 1),
        "current_pv_kw": round(current_pv, 1),
        "current_capacity_pct": round(100.0 * current_pv / cap, 1),
        "forecast_avg_kw": round(horizon_avg, 1),
        "forecast_delta_kw": round(horizon_avg - current_pv, 1),
        "n_installations": int(state.meta["n_installations"]),
        "n_feeders": len(FEEDERS),
        "grid_risk_status": grid_risk,
        "feeders_high_risk": n_high,
        "feeders_moderate_risk": n_mod,
        "fleet_composition": fleet,
        "capacity_by_feeder": cap_map,
        "feeder_snapshot": snap_rows,
        "history": history,
        "meta": {
            "n_installations": int(state.meta["n_installations"]),
            "feeders": list(state.meta["feeders"]),
            "total_capacity_kw": _f(state.meta["total_capacity_kw"]),
            "interval_min": int(state.meta["interval_min"]),
            "data_label": state.meta["data_label"],
            "location_note": state.meta["location_note"],
        },
        "disclaimer": DISCLAIMER,
    }


def get_forecast(state: AppState) -> dict:
    df = state.df
    m = state.forecaster.test_metrics_

    fc = state.forecaster.forecast_next(df)
    forecast = [
        {"timestamp": state._ts_json(ts), "prediction_kw": round(_f(p), 1)}
        for ts, p in zip(fc.timestamps, fc.predictions_kw)
    ]

    hist = df.tail(96)  # last 24 h
    history = [
        {"timestamp": state._ts_json(r.timestamp), "pv_kw": _f(r.pv_kw)}
        for r in hist.itertuples(index=False)
    ]

    baselines = [
        {"name": name, "mae_kw": round(_f(v), 1)}
        for name, v in m["baseline_mae"].items()
    ]
    baselines.append({"name": "ml_model", "mae_kw": round(_f(m["mae"]), 1)})

    return {
        "mae_kw": round(_f(m["mae"]), 1),
        "rmse_kw": round(_f(m["rmse"]), 1),
        "mape_daylight_pct": _safe(m["mape"]),
        "skill_vs_persistence": _safe(m["skill_persistence"]),
        "n_train": int(m["n_train"]),
        "n_test": int(m["n_test"]),
        "baselines": baselines,
        "forecast": forecast,
        "history": history,
        "meta": {
            "n_installations": int(state.meta["n_installations"]),
            "feeders": list(state.meta["feeders"]),
            "total_capacity_kw": _f(state.meta["total_capacity_kw"]),
            "interval_min": int(state.meta["interval_min"]),
            "data_label": state.meta["data_label"],
            "location_note": state.meta["location_note"],
        },
        "assumption_note": FORECAST_ASSUMPTION_NOTE,
    }


def cloud_simulate(state: AppState, cloud_cover: float,
                   day: str | None, time: str | None) -> dict:
    df = state.df

    # Validate day early so bad days give 404, not a deep error.
    if day is not None:
        if day not in {d.isoformat() for d in available_days(df)}:
            raise NotFoundError(f"Day '{day}' not present in dataset")

    ts_index = state._resolve_ts_index(day, time)
    impact = simulate_cloud_impact(df, state.total_capacity_kw,
                                   cloud_cover, ts_index=ts_index)

    fc_cloud, fc_ts = simulate_cloud_forecast(
        state.forecaster, df, cloud_cover, ts_index=ts_index)
    fc_base, _ = simulate_cloud_forecast(
        state.forecaster, df, None, ts_index=ts_index)

    hist_start = ts_index - 96
    hist = df.iloc[max(0, hist_start): ts_index + 1]
    history = [
        {
            "timestamp": state._ts_json(r.timestamp),
            "pv_kw": _f(r.pv_kw),
            "ghi_wm2": _f(r.ghi_wm2),
            "cloud_cover_sim": _f(r.cloud_cover_sim),
            "temp_air_c": _f(r.temp_air_c),
        }
        for r in hist.itertuples(index=False)
    ]

    warning = None if impact["is_daytime"] else (
        "Selected time is at night — solar generation is physically zero.")

    return {
        "impact": {
            "timestamp": state._ts_json(impact["timestamp"]),
            "ts_index": int(impact["ts_index"]),
            "is_daytime": bool(impact["is_daytime"]),
            "ghi_clear_wm2": round(_f(impact["ghi_clear_wm2"]), 1),
            "ghi_sim_wm2": round(_f(impact["ghi_sim_wm2"]), 1),
            "pv_now_kw": round(_f(impact["pv_now_kw"]), 1),
            "pv_sim_kw": round(_f(impact["pv_sim_kw"]), 1),
            "change_kw": round(_f(impact["change_kw"]), 1),
            "change_pct": _safe(impact["change_pct"]),
            "ramp_kw_per_min": round(_f(impact["ramp_kw_per_min"]), 2),
            "cloud_cover": _f(impact["cloud_cover"]),
        },
        "forecast_baseline_kw": [round(_f(v), 1) for v in fc_base],
        "forecast_cloud_kw": [round(_f(v), 1) for v in fc_cloud],
        "forecast_timestamps": [state._ts_json(t) for t in fc_ts],
        "history": history,
        "feeder_snapshot": state.feeder_snapshot_rows(cloud_cover),
        "warning": warning,
        "meta": {
            "n_installations": int(state.meta["n_installations"]),
            "feeders": list(state.meta["feeders"]),
            "total_capacity_kw": _f(state.meta["total_capacity_kw"]),
            "interval_min": int(state.meta["interval_min"]),
            "data_label": state.meta["data_label"],
            "location_note": state.meta["location_note"],
        },
    }


def get_feeders(state: AppState, cloud_cover: float | None) -> dict:
    df = state.df
    w = df.tail(FEEDER_HISTORY_WINDOW_HOURS * (60 // INTERVAL_MIN))
    timestamps = [state._ts_json(t) for t in w["timestamp"]]

    history = []
    for feeder in FEEDERS:
        col_id = feeder.lower().replace("-", "")
        ramp = feeder_ramp_series(df, feeder).tail(len(w))
        ramp_values = [_safe(v) or 0.0 for v in ramp.values]
        history.append({
            "feeder": feeder,
            "timestamps": timestamps,
            "pv_kw": [_f(v) for v in w[f"pv_{col_id}_kw"]],
            "load_kw": [_f(v) for v in w[f"load_{col_id}_kw"]],
            "ramp_kw_per_min": ramp_values,
            "max_abs_ramp_kw_per_min": round(
                max(abs(v) for v in ramp.values), 2),
        })

    return {
        "cloud_cover": cloud_cover,
        "snapshot": state.feeder_snapshot_rows(cloud_cover),
        "history_window_hours": FEEDER_HISTORY_WINDOW_HOURS,
        "history": history,
        "meta": {
            "n_installations": int(state.meta["n_installations"]),
            "feeders": list(state.meta["feeders"]),
            "total_capacity_kw": _f(state.meta["total_capacity_kw"]),
            "interval_min": int(state.meta["interval_min"]),
            "data_label": state.meta["data_label"],
            "location_note": state.meta["location_note"],
        },
        "disclaimer": DISCLAIMER,
    }


def run_intervention(state: AppState, feeder: str, cap_kw: float | None,
                     stress_test: bool) -> dict:
    if feeder not in FEEDERS:
        raise NotFoundError(
            f"Unknown feeder '{feeder}'. Valid: {', '.join(FEEDERS)}")

    rating = FEEDER_RATING_KW[feeder]
    effective_cap = cap_kw if cap_kw is not None else rating * EXPORT_LIMIT_FRAC

    if stress_test:
        replay = export_cap_scenario_stress(state.df, feeder,
                                            cap_kw=effective_cap)
    else:
        replay = export_cap_scenario(state.df, feeder, cap_kw=effective_cap)

    cmp = compare_scenarios(replay)
    daily = curtailment_profile(replay)

    # Replay window: last 7 days (same window as the Streamlit page).
    w = replay.tail(REPLAY_WINDOW_DAYS * 24 * (60 // INTERVAL_MIN))
    replay_points = [
        {
            "timestamp": state._ts_json(r.timestamp),
            "pv_baseline_kw": round(_f(r.pv_baseline_kw), 1),
            "pv_accepted_kw": round(_f(r.pv_accepted_kw), 1),
            "pv_curtailed_kw": round(_f(r.pv_curtailed_kw), 1),
            "load_kw": round(_f(r.load_kw), 1),
        }
        for r in w.itertuples(index=False)
    ]

    daily_points = [
        {"date": str(r.date), "curtailed_kwh": round(_f(r.pv_curtailed_kw), 1)}
        for r in daily.itertuples(index=False)
    ]

    return {
        "feeder": feeder,
        "cap_kw": round(_f(effective_cap), 1),
        "stress_test": stress_test,
        "rating_kw": _f(rating),
        "comparison": cmp,
        "replay": replay_points,
        "daily_curtailment": daily_points,
        "disclaimer": DISCLAIMER,
    }
