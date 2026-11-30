"""Cloud event simulator for GRIDWISE AI.

Maps a user-controlled simulated cloud-cover slider to:
  - attenuated irradiance and recomputed PV generation
  - generation change vs current conditions
  - ramp rate in kW per minute

All values are SIMULATED outputs of the synthetic engine.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .data_generator import clear_sky_ghi, INTERVAL_MIN
from .forecasting import SolarForecaster

# Nominal PV conversion used by the simulator (matches data_generator's
# lumped factors: 0.85 perf x mean installation performance ~0.98).
SIM_PV_CONVERSION = 0.83


def cloud_transmittance(cloud_cover: float) -> float:
    """Same nonlinear attenuation law as the data generator."""
    return 1.0 - 0.75 * cloud_cover ** 1.5


def peak_solar_index(df: pd.DataFrame, day: str | None = None) -> int:
    """Index of the highest-generation (near solar peak) timestep.

    Used as the default simulation timestamp so the Cloud Simulator
    opens on a physically meaningful daytime moment instead of midnight.
    """
    if day is not None:
        sub = df[pd.to_datetime(df["timestamp"]).dt.date
                 == pd.to_datetime(day).date()]
        if len(sub) == 0:
            raise ValueError(f"No dataset rows for day {day}")
    else:
        sub = df
    return int(sub["pv_kw"].idxmax())


def available_days(df: pd.DataFrame) -> list:
    """Sorted list of calendar days present in the dataset."""
    return sorted(pd.to_datetime(df["timestamp"]).dt.date.unique())


def day_timestamps(df: pd.DataFrame, day) -> pd.DatetimeIndex:
    """All 15-min timestamps of one calendar day (96 rows)."""
    mask = pd.to_datetime(df["timestamp"]).dt.date == day
    return pd.DatetimeIndex(pd.to_datetime(df.loc[mask, "timestamp"]))


def dataset_row_index(df: pd.DataFrame, ts: pd.Timestamp) -> int:
    """Dataset row index for a timestamp (raises if absent)."""
    idx = df.index[pd.to_datetime(df["timestamp"]) == pd.Timestamp(ts)]
    if len(idx) == 0:
        raise ValueError(f"Timestamp {ts} not present in dataset")
    return int(idx[0])


def simulate_cloud_impact(df: pd.DataFrame,
                          total_capacity_kw: float,
                          cloud_cover: float,
                          ts_index: int | None = None,
                          temp_air_c: float | None = None) -> dict:
    """Recompute generation at a chosen dataset timestep under a
    user-selected simulated cloud cover.

    ts_index defaults to the peak-solar daytime step so the simulator is
    never silently showing a zero-generation night moment.
    """
    if ts_index is None:
        ts_index = peak_solar_index(df)
    if not (0 <= ts_index < len(df)):
        raise ValueError(f"ts_index {ts_index} out of range")

    row = df.iloc[ts_index]
    ts_now = pd.DatetimeIndex([row["timestamp"]])
    ghi_clear = float(clear_sky_ghi(ts_now)[0])

    if temp_air_c is None:
        temp_air_c = float(row["temp_air_c"])

    ghi_sim = ghi_clear * cloud_transmittance(cloud_cover)
    cell_temp = temp_air_c + (ghi_sim / 800.0) * 25.0
    temp_derate = float(np.clip(1.0 - 0.004 * (cell_temp - 25.0), 0.5, 1.0))

    pv_sim = total_capacity_kw * (ghi_sim / 1000.0) * temp_derate \
        * SIM_PV_CONVERSION
    pv_sim = float(np.clip(pv_sim, 0.0, total_capacity_kw))

    # Baseline = the dataset's own simulated generation at this step.
    pv_now = float(row["pv_kw"])
    change_kw = pv_sim - pv_now
    change_pct = (change_kw / pv_now * 100.0) if pv_now > 1.0 else float("nan")

    # Ramp estimate: assume the cloud transition settles over ~10 minutes
    # (typical for cloud-edge passage; an engineering assumption).
    settle_min = 10.0
    ramp = change_kw / settle_min

    return {
        "timestamp": pd.Timestamp(row["timestamp"]),
        "ts_index": ts_index,
        "is_daytime": ghi_clear > 5.0,
        "ghi_clear_wm2": ghi_clear,
        "ghi_sim_wm2": ghi_sim,
        "pv_now_kw": pv_now,
        "pv_sim_kw": pv_sim,
        "change_kw": change_kw,
        "change_pct": change_pct,
        "ramp_kw_per_min": ramp,
        "cloud_cover": cloud_cover,
    }


def simulate_cloud_forecast(forecaster: SolarForecaster,
                            df: pd.DataFrame,
                            cloud_cover: float,
                            ts_index: int | None = None
                            ) -> tuple[np.ndarray, pd.DatetimeIndex]:
    """Forecast the six 15-min intervals AFTER the selected timestamp,
    under the simulated cloud cover.

    Baseline weather (temperature) comes from the dataset itself; only
    cloud cover is overridden. The model stays fixed - i.e. 'what if this
    sky condition persisted for the next 90 minutes?'
    """
    if ts_index is None:
        result = forecaster.forecast_next(df, cloud_override=cloud_cover)
        return result.predictions_kw, result.timestamps
    result = forecaster.forecast_from(df, start_index=ts_index,
                                      cloud_override=cloud_cover)
    return result.predictions_kw, result.timestamps
