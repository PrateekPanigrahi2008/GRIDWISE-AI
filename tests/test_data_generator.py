"""Tests for the synthetic data generator."""

import numpy as np
import pandas as pd
import pytest

from src.data_generator import (generate_dataset, generate_installations,
                                clear_sky_ghi, feeder_col,
                                FEEDERS, N_INSTALLATIONS)


@pytest.fixture(scope="module")
def dataset():
    return generate_dataset(seed=42)


def test_reproducible(dataset):
    again = generate_dataset(seed=42)
    pd.testing.assert_frame_equal(dataset["timeseries"],
                                  again["timeseries"])


def test_installation_count_and_types(dataset):
    inst = dataset["installations"]
    assert len(inst) == N_INSTALLATIONS
    assert set(inst["customer_type"]) <= {"residential", "commercial"}
    assert set(inst["feeder"]) == set(FEEDERS)
    assert (inst["capacity_kw"] > 0).all()


def test_timeseries_shape_and_columns(dataset):
    ts = dataset["timeseries"]
    expected_rows = 30 * 24 * 4  # 30 days of 15-min data
    assert len(ts) == expected_rows
    required = {"timestamp", "ghi_clear_wm2", "cloud_cover_sim", "ghi_wm2",
                "temp_air_c", "cell_temp_c", "pv_kw",
                "load_fdr01_kw", "load_fdr02_kw", "load_fdr03_kw",
                "pv_fdr01_kw", "pv_fdr02_kw", "pv_fdr03_kw"}
    assert required.issubset(ts.columns)


def test_irradiance_bounds_and_night(dataset):
    ts = dataset["timeseries"]
    assert (ts["ghi_wm2"] >= 0).all()
    assert (ts["ghi_wm2"] <= ts["ghi_clear_wm2"] + 1e-6).all()
    # At night (local 02:00) clear-sky GHI must be ~0
    night = ts[ts["timestamp"].dt.hour == 2]
    assert (night["ghi_clear_wm2"] < 1.0).all()
    # Midday clear-sky should be substantial
    noon = ts[(ts["timestamp"].dt.hour == 12)
              & (ts["cloud_cover_sim"] < 0.2)]
    assert (noon["ghi_wm2"] > 300).any()


def test_pv_generation_bounds(dataset):
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    assert (ts["pv_kw"] >= 0).all()
    assert (ts["pv_kw"] <= cap + 1e-6).all()
    # Night PV must be zero
    night = ts[ts["timestamp"].dt.hour == 2]
    assert (night["pv_kw"] < 1.0).all()


def test_pv_attributed_per_feeder_sums_to_total(dataset):
    ts = dataset["timeseries"]
    per_feeder = (ts["pv_fdr01_kw"] + ts["pv_fdr02_kw"]
                  + ts["pv_fdr03_kw"])
    assert np.allclose(per_feeder, ts["pv_kw"], atol=0.5)


def test_loads_positive(dataset):
    ts = dataset["timeseries"]
    for f in FEEDERS:
        col = f"load_{feeder_col(f)}_kw"
        assert (ts[col] > 0).all()


def test_cloud_cover_in_unit_interval(dataset):
    ts = dataset["timeseries"]
    assert (ts["cloud_cover_sim"] >= 0).all()
    assert (ts["cloud_cover_sim"] <= 1).all()


def test_clear_sky_ghi_shapes():
    ts = pd.date_range("2026-01-05", periods=96, freq="15min")
    ghi = clear_sky_ghi(ts)
    assert ghi.shape == (96,)
    assert (ghi >= 0).all()
    # Solar noon should exceed early morning
    idx_noon = 12 * 4
    assert ghi[idx_noon] > ghi[4]  # noon > 01:00
