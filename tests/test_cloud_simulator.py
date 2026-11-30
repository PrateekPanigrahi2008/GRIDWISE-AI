"""Tests for the cloud event simulator.

Verifies the physical response the dashboard depends on:
  - increased cloud cover reduces DAYTIME generation
  - NIGHTTIME generation remains zero regardless of cloud cover
  - timestamp selection defaults to a daytime peak-solar moment
"""

import numpy as np
import pandas as pd
import pytest

from src.data_generator import generate_dataset
from src.cloud_simulator import (simulate_cloud_impact, peak_solar_index,
                                 available_days, day_timestamps,
                                 dataset_row_index)
from src.forecasting import SolarForecaster


@pytest.fixture(scope="module")
def dataset():
    return generate_dataset(seed=42)


@pytest.fixture(scope="module")
def forecaster(dataset):
    fc = SolarForecaster(seed=42)
    fc.evaluate_holdout(dataset["timeseries"],
                        dataset["meta"]["total_capacity_kw"])
    return fc


def test_peak_solar_index_is_daytime(dataset):
    ts = dataset["timeseries"]
    idx = peak_solar_index(ts)
    hour = pd.Timestamp(ts["timestamp"].iloc[idx]).hour
    assert 9 <= hour <= 15  # near solar noon, never midnight
    assert ts["ghi_clear_wm2"].iloc[idx] > 400


def test_more_cloud_reduces_daytime_generation(dataset):
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    idx = peak_solar_index(ts)

    clear = simulate_cloud_impact(ts, cap, cloud_cover=0.0,
                                  ts_index=idx)
    mid = simulate_cloud_impact(ts, cap, cloud_cover=0.5, ts_index=idx)
    overcast = simulate_cloud_impact(ts, cap, cloud_cover=1.0,
                                     ts_index=idx)
    assert clear["pv_sim_kw"] > mid["pv_sim_kw"] > overcast["pv_sim_kw"]
    assert clear["ghi_sim_wm2"] > mid["ghi_sim_wm2"]
    # Overcast daytime output must collapse well below clear-sky output
    assert overcast["pv_sim_kw"] < 0.35 * clear["pv_sim_kw"]


def test_nighttime_generation_zero_regardless_of_cloud(dataset):
    """At night, generation must stay ~0 whether the sky is clear or
    overcast - the dashboard must never show fake night-time output."""
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    night_idx = int(ts.index[ts["timestamp"].dt.hour == 2][0])

    for cloud in (0.0, 0.5, 1.0):
        impact = simulate_cloud_impact(ts, cap, cloud_cover=cloud,
                                       ts_index=night_idx)
        assert not impact["is_daytime"]
        assert impact["ghi_sim_wm2"] == pytest.approx(0.0, abs=1e-6)
        assert impact["pv_sim_kw"] == pytest.approx(0.0, abs=1.0)
        assert impact["pv_now_kw"] == pytest.approx(0.0, abs=1.0)


def test_clear_sky_simulation_matches_dataset_at_low_cloud(dataset):
    """At ~0 cloud the simulator's physics should land near the dataset's
    own generation (both derive from the same physical model)."""
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    idx = peak_solar_index(ts)
    impact = simulate_cloud_impact(ts, cap, cloud_cover=0.1, ts_index=idx)
    # Within 15% of the dataset's simulated value (same physics, slightly
    # different lumped conversion factors).
    assert impact["pv_sim_kw"] == pytest.approx(
        ts["pv_kw"].iloc[idx], rel=0.15)


def test_timestamp_helpers(dataset):
    ts = dataset["timeseries"]
    days = available_days(ts)
    assert len(days) == 30
    day = days[0]
    day_ts = day_timestamps(ts, day)
    assert len(day_ts) == 96  # 24h of 15-min steps

    idx = dataset_row_index(ts, day_ts[10])
    assert ts["timestamp"].iloc[idx] == day_ts[10]

    with pytest.raises(ValueError):
        dataset_row_index(ts, pd.Timestamp("1999-01-01 00:00"))

    with pytest.raises(ValueError):
        simulate_cloud_impact(ts, 1000.0, 0.5, ts_index=-1)


def test_forecast_from_daytime_with_cloud_override(dataset, forecaster):
    ts = dataset["timeseries"]
    idx = peak_solar_index(ts)

    clear = forecaster.forecast_from(ts, start_index=idx,
                                     cloud_override=0.0)
    overcast = forecaster.forecast_from(ts, start_index=idx,
                                        cloud_override=1.0)
    assert len(clear.predictions_kw) == 6
    assert len(overcast.predictions_kw) == 6
    assert (clear.predictions_kw >= 0).all()
    # Overcast forecast must be materially lower than clear-sky forecast
    assert overcast.predictions_kw.mean() < 0.8 * clear.predictions_kw.mean()
    # Timestamps continue after the selected moment
    assert clear.timestamps[0] == ts["timestamp"].iloc[idx + 1]


def test_forecast_from_invalid_index(dataset, forecaster):
    with pytest.raises(ValueError):
        forecaster.forecast_from(dataset["timeseries"], start_index=-5)
