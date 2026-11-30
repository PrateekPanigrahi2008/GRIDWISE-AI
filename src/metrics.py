"""Evaluation metrics for forecasting and intervention comparison."""

from __future__ import annotations

import numpy as np
import pandas as pd


def mae(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    """Mean Absolute Error (kW)."""
    return float(np.mean(np.abs(np.asarray(y_true) - np.asarray(y_pred))))


def rmse(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    """Root Mean Squared Error (kW)."""
    return float(np.sqrt(np.mean((np.asarray(y_true) - np.asarray(y_pred)) ** 2)))


def mape(y_true: np.ndarray, y_pred: np.ndarray,
         min_denominator: float = 5.0) -> float:
    """MAPE (%) computed only where |y_true| >= min_denominator.

    Night-time zero-generation rows would explode ordinary MAPE, so they
    are excluded - this is stated explicitly rather than hidden.
    """
    mask = np.abs(np.asarray(y_true)) >= min_denominator
    if not mask.any():
        return float("nan")
    return float(100.0 * np.mean(np.abs(
        (np.asarray(y_true)[mask] - np.asarray(y_pred)[mask])
        / np.asarray(y_true)[mask])))


def skill_score(y_true: np.ndarray, y_pred: np.ndarray,
                baseline: np.ndarray) -> float:
    """Forecast skill vs a baseline (1.0 = perfect, 0.0 = no better than
    baseline, negative = worse). Uses MAE as the scoring rule."""
    e_model = mae(y_true, y_pred)
    e_base = mae(y_true, baseline)
    if e_base == 0:
        return float("nan")
    return float(1.0 - e_model / e_base)


def summarize_metrics(y_true: np.ndarray, y_pred: np.ndarray,
                      baseline: np.ndarray) -> pd.DataFrame:
    """One-row metric table for display in Streamlit."""
    return pd.DataFrame({
        "Metric": ["MAE (kW)", "RMSE (kW)", "MAPE % (daylight)",
                   "Skill vs persistence"],
        "Model": [mae(y_true, y_pred), rmse(y_true, y_pred),
                  mape(y_true, y_pred), skill_score(y_true, y_pred, baseline)],
        "Persistence baseline": [mae(y_true, baseline),
                                 rmse(y_true, baseline),
                                 mape(y_true, baseline), 0.0],
    })


def ramp_kw_per_min(series_kw: np.ndarray,
                    interval_min: int = 15) -> np.ndarray:
    """Step-to-step ramp rate in kW per minute."""
    diff = np.diff(np.asarray(series_kw, dtype=float))
    return diff / interval_min
