"""Counterfactual intervention replay for GRIDWISE AI.

Scenario A: baseline - all PV export accepted by the feeder.
Scenario B: simulated intervention - an export cap curtails PV above a
feeder export limit.

This is a SIMULATION of a policy intervention, not a live grid-control
action and not a statutory compliance finding.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .data_generator import FEEDERS, INTERVAL_MIN, feeder_col
from .feeder_engine import FEEDER_RATING_KW, EXPORT_LIMIT_FRAC

HOURS_PER_INTERVAL = INTERVAL_MIN / 60.0


def export_cap_scenario(df: pd.DataFrame, feeder: str,
                        cap_kw: float | None = None) -> pd.DataFrame:
    """Replay one feeder's timeline under baseline vs export-cap.

    Returns a per-timestep frame with baseline PV, capped (accepted) PV,
    curtailed PV, feeder load and export for both scenarios.
    """
    col_id = feeder_col(feeder)
    pv = df[f"pv_{col_id}_kw"].to_numpy(dtype=float)
    load = df[f"load_{col_id}_kw"].to_numpy(dtype=float)
    rating = FEEDER_RATING_KW[feeder]
    if cap_kw is None:
        cap_kw = rating * EXPORT_LIMIT_FRAC

    accepted = np.minimum(pv, load + cap_kw)
    curtailed = pv - accepted

    return pd.DataFrame({
        "timestamp": df["timestamp"].to_numpy(),
        "pv_baseline_kw": pv,
        "pv_accepted_kw": accepted,
        "pv_curtailed_kw": curtailed,
        "load_kw": load,
        "export_baseline_kw": np.maximum(0.0, pv - load),
        "export_capped_kw": np.maximum(0.0, accepted - load),
    })


def compare_scenarios(replay: pd.DataFrame) -> dict:
    """Aggregate Scenario A vs Scenario B over the replay window."""
    hours = HOURS_PER_INTERVAL
    baseline_accepted = replay["pv_baseline_kw"].sum() * hours
    capped_accepted = replay["pv_accepted_kw"].sum() * hours
    curtailed = replay["pv_curtailed_kw"].sum() * hours
    export_a = replay["export_baseline_kw"].sum() * hours
    export_b = replay["export_capped_kw"].sum() * hours

    return {
        "energy_accepted_A_kwh": round(float(baseline_accepted), 1),
        "energy_accepted_B_kwh": round(float(capped_accepted), 1),
        "energy_curtailed_kwh": round(float(curtailed), 1),
        "export_energy_A_kwh": round(float(export_a), 1),
        "export_energy_B_kwh": round(float(export_b), 1),
        "export_reduction_pct": round(
            100.0 * (export_a - export_b) / export_a, 1)
            if export_a > 0 else 0.0,
        "solar_utilisation_A_pct": round(
            100.0 * baseline_accepted / baseline_accepted, 1)
            if baseline_accepted > 0 else 0.0,
        "solar_utilisation_B_pct": round(
            100.0 * capped_accepted / baseline_accepted, 1)
            if baseline_accepted > 0 else 0.0,
    }


def curtailment_profile(replay: pd.DataFrame) -> pd.DataFrame:
    """Daily curtailed-energy profile for charting."""
    r = replay.copy()
    r["date"] = pd.to_datetime(r["timestamp"]).dt.date
    daily = r.groupby("date")["pv_curtailed_kw"].sum() * HOURS_PER_INTERVAL
    return daily.reset_index()
    # columns: date, pv_curtailed_kw (kWh/day)


def all_feeders_replay(df: pd.DataFrame,
                       cap_frac: float = EXPORT_LIMIT_FRAC) -> dict:
    """Replay for every feeder with its assumed rating-based cap."""
    out = {}
    for feeder in FEEDERS:
        out[feeder] = export_cap_scenario(
            df, feeder, cap_kw=FEEDER_RATING_KW[feeder] * cap_frac)
    return out


# ---------------------------------------------------------------------------
# High-penetration stress-test scenario (fully SYNTHETIC)
# ---------------------------------------------------------------------------

def stress_test_scenario(df: pd.DataFrame, feeder: str,
                         penetration_factor: float = 3.0,
                         load_factor: float = 0.55) -> pd.DataFrame:
    """Build a high-solar-penetration variant of one feeder's timeline.

    SYNTHETIC STRESS TEST - clearly-labelled scenario, not a measurement
    or a prediction about any real feeder.

    Physical consistency is preserved: the same 15-min timestamps and
    the same irradiance/cloud/temperature shapes drive PV; only the
    scale changes, as if the feeder had ~3x the rooftop capacity and
    lighter daytime demand (widespread efficiency/DR - an assumption).
    """
    col_id = feeder_col(feeder)
    pv = df[f"pv_{col_id}_kw"].to_numpy(dtype=float) * penetration_factor
    load = df[f"load_{col_id}_kw"].to_numpy(dtype=float) * load_factor
    return pd.DataFrame({
        "timestamp": df["timestamp"].to_numpy(),
        f"pv_{col_id}_kw": pv,
        f"load_{col_id}_kw": load,
    })


def export_cap_scenario_stress(df: pd.DataFrame, feeder: str,
                               cap_kw: float | None = None,
                               penetration_factor: float = 3.0,
                               load_factor: float = 0.55) -> pd.DataFrame:
    """Run the export-cap replay on the stress-test scenario data.

    Same accepted/export/curtailed arithmetic as the normal scenario:
    accepted = min(pv, load + cap), so accepted PV never exceeds feeder
    load plus the configured export cap.
    """
    stress = stress_test_scenario(df, feeder, penetration_factor,
                                  load_factor)
    col_id = feeder_col(feeder)
    pv = stress[f"pv_{col_id}_kw"].to_numpy(dtype=float)
    load = stress[f"load_{col_id}_kw"].to_numpy(dtype=float)
    rating = FEEDER_RATING_KW[feeder]
    if cap_kw is None:
        cap_kw = rating * EXPORT_LIMIT_FRAC

    accepted = np.minimum(pv, load + cap_kw)
    curtailed = pv - accepted

    return pd.DataFrame({
        "timestamp": df["timestamp"].to_numpy(),
        "pv_baseline_kw": pv,
        "pv_accepted_kw": accepted,
        "pv_curtailed_kw": curtailed,
        "load_kw": load,
        "export_baseline_kw": np.maximum(0.0, pv - load),
        "export_capped_kw": np.maximum(0.0, accepted - load),
        "scenario": "stress_test (SIMULATED)",
    })
