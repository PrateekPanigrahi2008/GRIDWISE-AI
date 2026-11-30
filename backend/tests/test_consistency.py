"""Consistency tests: API responses must match the Phase-1 Streamlit numbers
exactly (same seed, same modules — the backend must not diverge)."""

from __future__ import annotations

import math

from app.state import get_state
from app.services.gridwise import (
    cloud_simulate,
    get_forecast,
    get_overview,
    run_intervention,
)


def test_forecast_matches_streamlit_pipeline():
    """test_metrics_ must equal what SolarForecaster.evaluate_holdout gives
    when run directly (identical to the Streamlit app's cached model)."""
    state = get_state()
    assert state.forecaster.test_metrics_["mae"] >= 0

    from src.data_generator import load_dataset
    data = load_dataset(seed=42)
    fc2 = __import__("src.forecasting", fromlist=["SolarForecaster"]) \
        .SolarForecaster(seed=42)
    fc2.evaluate_holdout(data["timeseries"],
                         data["meta"]["total_capacity_kw"])
    assert math.isclose(state.forecaster.test_metrics_["mae"],
                        fc2.test_metrics_["mae"], rel_tol=1e-9)


def test_intervention_matches_phase1_module():
    state = get_state()
    svc = run_intervention(state, "FDR-01", None, False)

    from src.intervention import compare_scenarios, export_cap_scenario
    from src.feeder_engine import FEEDER_RATING_KW
    ref = export_cap_scenario(state.df, "FDR-01",
                              cap_kw=FEEDER_RATING_KW["FDR-01"] * 0.40)
    ref_cmp = compare_scenarios(ref)
    assert svc["comparison"] == ref_cmp


def test_cloud_impact_matches_phase1_module():
    state = get_state()
    svc = cloud_simulate(state, 0.5, None, None)

    from src.cloud_simulator import simulate_cloud_impact
    ref = simulate_cloud_impact(state.df, state.total_capacity_kw, 0.5)
    assert math.isclose(svc["impact"]["pv_sim_kw"],
                        round(ref["pv_sim_kw"], 1), abs_tol=0.05)
    assert math.isclose(svc["impact"]["ramp_kw_per_min"],
                        round(ref["ramp_kw_per_min"], 2), abs_tol=0.005)
