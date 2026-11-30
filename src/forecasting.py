"""Solar generation forecasting pipeline for GRIDWISE AI.

Approach:
  - Physical baseline: clear-sky GHI x capacity x nominal conversion
    (a "clear-sky model" - the classic physical benchmark).
  - ML model: scikit-learn HistGradientBoostingRegressor on exogenous
    features (time, solar geometry, weather). Exogenous-only features
    let one model predict any future step directly, avoiding
    error-accumulating recursive multi-step forecasts.
  - Assumption (labelled in UI): future cloud cover / weather is assumed
    known for the forecast horizon (perfect-NWP assumption).
  - Chronological 80/20 train/test split - no shuffling, so metrics are
    honest out-of-sample numbers on the held-out final days.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

FORECAST_STEPS = 6  # 6 x 15-min = 90 minutes ahead


# ---------------------------------------------------------------------------
# Feature engineering
# ---------------------------------------------------------------------------

def build_features(df: pd.DataFrame) -> pd.DataFrame:
    """Exogenous features from timestamp + simulated weather columns."""
    ts = df["timestamp"]
    hour = ts.dt.hour + ts.dt.minute / 60.0
    doy = ts.dt.dayofyear

    # Cyclical encodings so hour 23:45 is "near" hour 00:00 to the model.
    return pd.DataFrame({
        "hour_sin": np.sin(2 * np.pi * hour / 24.0),
        "hour_cos": np.cos(2 * np.pi * hour / 24.0),
        "doy_sin": np.sin(2 * np.pi * doy / 365.0),
        "doy_cos": np.cos(2 * np.pi * doy / 365.0),
        "cloud_cover_sim": df["cloud_cover_sim"],
        "ghi_clear_wm2": df["ghi_clear_wm2"],
        "temp_air_c": df["temp_air_c"],
        "is_daylight": (df["ghi_clear_wm2"] > 5.0).astype(int),
    })


def persistence_baseline(pv_kw: np.ndarray, steps: int = 1) -> np.ndarray:
    """Persistence: next value = current value (shifted by `steps`)."""
    out = np.empty_like(pv_kw, dtype=float)
    out[:steps] = pv_kw[0]
    out[steps:] = pv_kw[:-steps]
    return out


def clear_sky_baseline(df: pd.DataFrame, total_capacity_kw: float) -> np.ndarray:
    """Physical baseline: clear-sky irradiance x capacity x nominal
    conversion factor (0.75 lumped derate)."""
    return np.clip(
        df["ghi_clear_wm2"].to_numpy() / 1000.0 * total_capacity_kw * 0.75,
        0.0, total_capacity_kw)


# ---------------------------------------------------------------------------
# Model container
# ---------------------------------------------------------------------------

@dataclass
class ForecastResult:
    predictions_kw: np.ndarray
    timestamps: pd.DatetimeIndex


class SolarForecaster:
    """Wraps feature building, training, and multi-step prediction."""

    def __init__(self, seed: int = 42) -> None:
        self.seed = seed
        self.model: HistGradientBoostingRegressor | None = None
        self.feature_names_: list[str] = []
        self.train_idx_: int = 0
        self.test_metrics_: dict | None = None

    # -- training ----------------------------------------------------------

    def train_test_split(self, df: pd.DataFrame,
                         train_frac: float = 0.8) -> tuple[pd.DataFrame,
                                                           pd.DataFrame]:
        """Chronological split (no shuffling)."""
        n = len(df)
        cut = int(n * train_frac)
        return df.iloc[:cut].copy(), df.iloc[cut:].copy()

    def fit(self, df: pd.DataFrame) -> "SolarForecaster":
        """Fit on the full provided frame (caller controls the split)."""
        X = build_features(df)
        y = df["pv_kw"].to_numpy()
        self.model = HistGradientBoostingRegressor(
            max_iter=300,
            learning_rate=0.08,
            max_depth=6,
            random_state=self.seed,
        )
        self.model.fit(X, y)
        self.feature_names_ = list(X.columns)
        return self
    def predict(self, df_future: pd.DataFrame) -> np.ndarray:
        if self.model is None:
            raise RuntimeError("Forecaster not fitted; call fit() first.")
        X = build_features(df_future)
        return np.clip(self.model.predict(X), 0.0, None)

    # -- evaluation --------------------------------------------------------

    def evaluate_holdout(self, df: pd.DataFrame,
                         total_capacity_kw: float,
                         train_frac: float = 0.8) -> dict:
        """Chronological hold-out evaluation with baselines.

        Evaluation protocol: 1-step-ahead predictions on the held-out
        final 20% of the timeline (weather inputs are the simulated
        actuals - i.e. a nowcast-quality test, consistent with the
        perfect-NWP assumption stated in the UI).
        """
        train_df, test_df = self.train_test_split(df, train_frac)
        self.train_idx_ = len(train_df)

        self.fit(train_df)
        pred = self.predict(test_df)

        y_true = test_df["pv_kw"].to_numpy()
        pers = persistence_baseline(df["pv_kw"].to_numpy(),
                                    steps=1)[self.train_idx_:]
        clear = clear_sky_baseline(test_df, total_capacity_kw)

        # Keep the aligned evaluation arrays so UI/tests can reconstruct
        # the exact same numbers without re-deriving slices (misaligned
        # slicing previously caused a 576-vs-575 broadcast error).
        self.eval_arrays_ = {
            "timestamps": test_df["timestamp"],
            "y_true": y_true,
            "y_pred": pred,
            "persistence": pers,
            "clear_sky": clear,
        }

        from .metrics import mae, rmse, mape, skill_score

        self.test_metrics_ = {
            "mae": mae(y_true, pred),
            "rmse": rmse(y_true, pred),
            "mape": mape(y_true, pred),
            "skill_persistence": skill_score(y_true, pred, pers),
            "baseline_mae": {"persistence": mae(y_true, pers),
                             "clear_sky": mae(y_true, clear)},
            "n_train": len(train_df),
            "n_test": len(test_df),
        }
        return self.test_metrics_

    # -- multi-step forecast -----------------------------------------------

    def forecast_next(self, df: pd.DataFrame,
                      cloud_override: float | None = None,
                      steps: int = FORECAST_STEPS) -> ForecastResult:
        """Predict the next `steps` x 15-min intervals beyond the dataset end.

        Weather features for future steps use the last observed diurnal
        pattern shifted forward, with an optional cloud_override applied
        uniformly (the cloud-simulator hook).
        """
        if self.model is None:
            raise RuntimeError("Forecaster not fitted; call fit() first.")

        last_ts = df["timestamp"].iloc[-1]
        future_ts = pd.date_range(last_ts + pd.Timedelta(minutes=15),
                                  periods=steps, freq="15min")

        future = pd.DataFrame({"timestamp": future_ts})
        future["cloud_cover_sim"] = (
            cloud_override if cloud_override is not None
            else df["cloud_cover_sim"].iloc[-1])
        # Clear-sky GHI for future timestamps: recompute via data_generator.
        from .data_generator import clear_sky_ghi
        future["ghi_clear_wm2"] = clear_sky_ghi(future_ts)
        # Temperature: same time-of-day from the last simulated day.
        tod = future_ts.hour * 60 + future_ts.minute
        hist_tod = df["timestamp"].dt.hour * 60 + df["timestamp"].dt.minute
        day_window = df.iloc[-96:]  # last 24h
        temps = {}
        for t in tod:
            mask = (hist_tod.iloc[-96:].to_numpy() == t)
            temps[t] = day_window["temp_air_c"].to_numpy()[mask].mean() \
                if mask.any() else day_window["temp_air_c"].mean()
        future["temp_air_c"] = [temps[t] for t in tod]

        preds = self.predict(future)
        return ForecastResult(predictions_kw=preds, timestamps=future_ts)

    def forecast_from(self, df: pd.DataFrame, start_index: int,
                      cloud_override: float | None = None,
                      steps: int = FORECAST_STEPS) -> ForecastResult:
        """Predict the `steps` intervals after dataset row `start_index`.

        Unlike forecast_next (dataset end), this anchors the forecast at
        an arbitrary in-dataset timestamp - used by the Cloud Simulator
        when the user picks a daytime simulation moment. Clear-sky GHI is
        recomputed from solar geometry for the future timestamps;
        temperature comes from the same time-of-day on surrounding days
        so features stay physically consistent with the dataset.
        """
        if self.model is None:
            raise RuntimeError("Forecaster not fitted; call fit() first.")
        if not (0 <= start_index < len(df)):
            raise ValueError(f"start_index {start_index} out of range")

        anchor_ts = pd.Timestamp(df["timestamp"].iloc[start_index])
        future_ts = pd.date_range(anchor_ts + pd.Timedelta(minutes=15),
                                  periods=steps, freq="15min")

        future = pd.DataFrame({"timestamp": future_ts})
        future["cloud_cover_sim"] = (
            cloud_override if cloud_override is not None
            else float(df["cloud_cover_sim"].iloc[start_index]))
        from .data_generator import clear_sky_ghi
        future["ghi_clear_wm2"] = clear_sky_ghi(future_ts)

        # Temperature: mean over the same time-of-day across the last
        # 7 simulated days (stable diurnal estimate).
        tod = future_ts.hour * 60 + future_ts.minute
        w = df.iloc[max(0, start_index - 7 * 96): start_index + 1]
        w_tod = np.asarray(w["timestamp"].dt.hour) * 60 \
            + np.asarray(w["timestamp"].dt.minute)
        w_temp = w["temp_air_c"].to_numpy()
        temps = []
        for t in tod:
            mask = w_tod == t
            temps.append(float(w_temp[mask].mean()) if mask.any()
                         else float(w_temp.mean()))
        future["temp_air_c"] = temps

        preds = self.predict(future)
        return ForecastResult(predictions_kw=preds, timestamps=future_ts)
