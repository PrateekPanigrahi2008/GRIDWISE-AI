"""Tests for the forecasting pipeline."""

import numpy as np
import pandas as pd
import pytest

from src.data_generator import generate_dataset
from src.forecasting import (SolarForecaster, build_features,
                             persistence_baseline, clear_sky_baseline,
                             FORECAST_STEPS)
from src.metrics import mae, rmse, mape, skill_score


@pytest.fixture(scope="module")
def dataset():
    return generate_dataset(seed=42)


def test_build_features_shape(dataset):
    feats = build_features(dataset["timeseries"])
    assert len(feats) == len(dataset["timeseries"])
    assert "hour_sin" in feats.columns
    assert feats.notna().all().all()


def test_persistence_baseline(dataset):
    pv = dataset["timeseries"]["pv_kw"].to_numpy()
    pers = persistence_baseline(pv, steps=1)
    assert len(pers) == len(pv)
    assert np.allclose(pers[1:], pv[:-1])


def test_clear_sky_baseline_bounds(dataset):
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    base = clear_sky_baseline(ts, cap)
    assert (base >= 0).all()
    assert (base <= cap).all()


def test_holdout_evaluation_runs(dataset):
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    fc = SolarForecaster(seed=42)
    m = fc.evaluate_holdout(ts, cap)
    assert m["n_train"] + m["n_test"] == len(ts)
    assert m["n_test"] == len(ts) // 5
    # Metrics must be finite and non-negative
    assert np.isfinite(m["mae"]) and m["mae"] >= 0
    assert np.isfinite(m["rmse"]) and m["rmse"] >= 0
    # Model must beat the persistence baseline (skill > 0) on simulated
    # data with real weather signal - if not, the pipeline is broken.
    assert m["skill_persistence"] > 0.0


def test_forecast_next_steps_and_order(dataset):
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    fc = SolarForecaster(seed=42)
    fc.evaluate_holdout(ts, cap)
    result = fc.forecast_next(ts)
    assert len(result.predictions_kw) == FORECAST_STEPS
    assert (result.predictions_kw >= 0).all()
    # Timestamps continue after the dataset's last step
    assert result.timestamps[0] > ts["timestamp"].iloc[-1]
    assert len(result.timestamps) == FORECAST_STEPS


def test_forecast_cloud_override_reduces_output(dataset):
    """Heavy simulated cloud should lower the forecast vs clear sky."""
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    fc = SolarForecaster(seed=42)
    fc.evaluate_holdout(ts, cap)
    clear = fc.forecast_next(ts, cloud_override=0.0).predictions_kw
    cloudy = fc.forecast_next(ts, cloud_override=1.0).predictions_kw
    assert cloudy.mean() < clear.mean()


def test_metrics_module():
    y = np.array([10.0, 20.0, 30.0, 0.0])
    p = np.array([12.0, 18.0, 33.0, 0.0])
    assert mae(y, p) == pytest.approx(1.75)
    assert rmse(y, p) > 0
    # MAPE should exclude the zero row (min_denominator default 5)
    assert mape(y, p) == pytest.approx(
        100 * np.mean([2 / 10, 2 / 20, 3 / 30]))
    assert skill_score(y, p, y + 5) > 0  # better than a worse baseline


def test_forecaster_predict_before_fit_raises(dataset):
    fc = SolarForecaster()
    with pytest.raises(RuntimeError):
        fc.predict(dataset["timeseries"])


def test_eval_arrays_aligned(dataset):
    """Regression: UI summarized eval arrays must be same length and
    timestamp-aligned; mismatched slicing previously raised
    'operands could not be broadcast together with shapes (576,) (575,)'.
    """
    ts = dataset["timeseries"]
    cap = dataset["meta"]["total_capacity_kw"]
    fc = SolarForecaster(seed=42)
    m = fc.evaluate_holdout(ts, cap)
    arrs = fc.eval_arrays_
    n = m["n_test"]
    # All stored arrays must equal the held-out test length
    assert len(arrs["y_true"]) == n
    assert len(arrs["y_pred"]) == n
    assert len(arrs["persistence"]) == n
    assert len(arrs["timestamps"]) == n
    # Timestamps must be exactly the chronological test window
    assert arrs["timestamps"].iloc[0] == ts["timestamp"].iloc[m["n_train"]]
    # summarize_metrics must run without broadcast errors
    from src.metrics import summarize_metrics
    summary = summarize_metrics(arrs["y_true"], arrs["y_pred"],
                                arrs["persistence"])
    assert np.isfinite(summary["Model"].iloc[0])
    # Stored y_pred must be the model's own predictions (not a shifted copy)
    manual = fc.predict(ts.iloc[m["n_train"]:])
    assert np.allclose(arrs["y_pred"], manual)
