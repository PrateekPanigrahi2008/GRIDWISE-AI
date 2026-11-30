"""Synthetic data engine for GRIDWISE AI (Phase 1).

Generates reproducible, clearly-labelled SIMULATED data for:
  - 100 rooftop solar installations (residential + commercial)
  - 3 distribution feeders
  - 15-minute time series: irradiance, cloud cover, temperature,
    PV generation, feeder load

Engineering assumptions (documented, not real measurements):
  - Location: Bhubaneswar-like coordinates (20.30 N, 85.82 E) used only
    for solar-geometry realism.
  - Clear-sky irradiance from standard solar-geometry equations.
  - Cloud cover modelled as smooth, correlated random field (0..1).
  - PV output: simple PVWatts-style model with temperature derating.
  - Loads: diurnal residential (morning+evening peaks) and commercial
    (daytime peak) shape profiles with noise.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

SEED = 42
LATITUDE = 20.30   # deg N  (Bhubaneswar-like, used for solar geometry only)
LONGITUDE = 85.82  # deg E
TIMEZONE_OFFSET_H = 5.5  # IST

# 30 days of 15-minute data = 2,880 steps. Keeps training fast on laptops.
N_DAYS = 30
INTERVAL_MIN = 15

FEEDERS = ("FDR-01", "FDR-02", "FDR-03")


def feeder_col(feeder: str) -> str:
    """Normalize a feeder ID for column names: "FDR-01" -> "fdr01"."""
    return feeder.lower().replace("-", "")

# Per-feeder aggregate load magnitude ranges (kW) - engineering assumptions.
FEEDER_PEAK_LOAD_KW = {"FDR-01": 900.0, "FDR-02": 1200.0, "FDR-03": 700.0}

N_INSTALLATIONS = 100


# ---------------------------------------------------------------------------
# Solar geometry helpers
# ---------------------------------------------------------------------------

def _day_of_year(ts: pd.DatetimeIndex) -> np.ndarray:
    return np.asarray(ts.day_of_year, dtype=float)


def _solar_position(ts: pd.DatetimeIndex) -> tuple[np.ndarray, np.ndarray]:
    """Approximate solar elevation/azimuth (degrees) for a timestamp index.

    Uses standard low-precision solar position equations (Spencer-style
    approximations), accurate to ~0.5 deg - sufficient for simulation.
    """
    n = _day_of_year(ts)
    # fractional hour of local solar time
    # ts.hour / ts.minute are pandas Index objects; force ndarray math so
    # the returned elevation/azimuth are plain NumPy arrays (pandas 3.x
    # propagates Index through arithmetic, which breaks mask assignment).
    hour = np.asarray(ts.hour, dtype=float) + np.asarray(ts.minute) / 60.0
    solar_time = hour + LONGITUDE / 15.0 - TIMEZONE_OFFSET_H

    gamma = 2.0 * np.pi / 365.0 * (n - 1.0)
    decl = (
        0.006918
        - 0.399912 * np.cos(gamma)
        + 0.070257 * np.sin(gamma)
        - 0.006758 * np.cos(2 * gamma)
        + 0.000907 * np.sin(2 * gamma)
        - 0.002697 * np.cos(3 * gamma)
        + 0.00148 * np.sin(3 * gamma)
    )  # radians (Cooper/Spencer equation)

    lat = np.radians(LATITUDE)
    # hour angle: 0 at solar noon
    ha = np.radians(15.0 * (solar_time - 12.0))

    cos_zenith = (
        np.sin(lat) * np.sin(decl) + np.cos(lat) * np.cos(decl) * np.cos(ha)
    )
    cos_zenith = np.clip(cos_zenith, -1.0, 1.0)
    elevation = np.degrees(np.arcsin(cos_zenith))
    azimuth = np.degrees(np.arctan2(
        np.sin(ha),
        np.cos(ha) * np.sin(lat) - np.tan(decl) * np.cos(lat),
    ))
    return elevation, azimuth


def clear_sky_ghi(ts: pd.DatetimeIndex) -> np.ndarray:
    """Clear-sky GHI in W/m2 using a simple atmospheric-transmission model."""
    elevation, _ = _solar_position(ts)
    # Maximum plausible clear-sky GHI ~ 1000 W/m2 at zenith, air-mass scaling.
    airmass = 1.0 / np.maximum(np.sin(np.radians(np.maximum(elevation, 0.1))), 0.05)
    ghi = 1000.0 * np.sin(np.radians(np.maximum(elevation, 0.0))) ** 1.2
    ghi = ghi * np.exp(-0.14 * (airmass - 1.0))
    # Zero out below horizon
    ghi[elevation <= 0] = 0.0
    return np.clip(ghi, 0.0, 1200.0)


# ---------------------------------------------------------------------------
# Cloud cover model
# ---------------------------------------------------------------------------

def _smooth_noise(n_steps: int, rng: np.random.Generator,
                  correlation_minutes: float = 90.0) -> np.ndarray:
    """Generate smooth correlated noise in [0, 1] via gaussian filtering
    of white noise (cheap, reproducible, offline)."""
    steps_per_corr = max(1, int(correlation_minutes / INTERVAL_MIN))
    white = rng.normal(size=n_steps + 4 * steps_per_corr)
    kernel = np.exp(-0.5 * (np.arange(-2 * steps_per_corr,
                                     2 * steps_per_corr + 1)
                            / (steps_per_corr / 2.0)) ** 2)
    kernel /= kernel.sum()
    smooth = np.convolve(white, kernel, mode="same")[2 * steps_per_corr:
                                                    2 * steps_per_corr + n_steps]
    # Map normal noise to a bimodal-ish 0..1 cover distribution
    cover = 1.0 / (1.0 + np.exp(-2.5 * smooth))
    return np.clip(cover, 0.0, 1.0)


# ---------------------------------------------------------------------------
# Installation fleet
# ---------------------------------------------------------------------------

def generate_installations(rng: np.random.Generator) -> pd.DataFrame:
    """Create the 100-installation fleet table (static attributes)."""
    n = N_INSTALLATIONS
    feeder = rng.choice(FEEDERS, size=n, p=[0.4, 0.35, 0.25])
    is_commercial = rng.random(n) < 0.3

    capacity_kw = np.where(
        is_commercial,
        rng.uniform(20.0, 80.0, n),   # commercial rooftop systems
        rng.uniform(3.0, 10.0, n),    # residential rooftop systems
    )
    tilt_deg = np.where(is_commercial,
                        rng.uniform(10.0, 15.0, n),
                        rng.uniform(15.0, 25.0, n))
    azimuth_deg = rng.uniform(150.0, 210.0, n)  # near-south facing

    return pd.DataFrame({
        "installation_id": [f"INST-{i:03d}" for i in range(1, n + 1)],
        "feeder": feeder,
        "customer_type": np.where(is_commercial, "commercial", "residential"),
        "capacity_kw": np.round(capacity_kw, 1),
        "tilt_deg": np.round(tilt_deg, 1),
        "azimuth_deg": np.round(azimuth_deg, 1),
    })


# ---------------------------------------------------------------------------
# Main time-series generator
# ---------------------------------------------------------------------------

def generate_dataset(start: str = "2026-01-05", seed: int = SEED) -> dict:
    """Generate the full synthetic dataset.

    Returns dict with:
      "timeseries"  : DataFrame (15-min steps)
      "installations": DataFrame (fleet table)
      "meta"        : dict of labels/assumptions
    """
    rng = np.random.default_rng(seed)
    ts = pd.date_range(start=start, periods=N_DAYS * 24 * 4,
                       freq=f"{INTERVAL_MIN}min")

    ghi_clear = clear_sky_ghi(ts)
    cloud = _smooth_noise(len(ts), rng)

    # Cloud transmittance: attenuation grows nonlinearly with cover.
    transmittance = 1.0 - 0.75 * cloud ** 1.5
    ghi = ghi_clear * transmittance

    # Ambient temperature (deg C): diurnal cycle + cloud damping.
    hour = np.asarray(ts.hour, dtype=float) + np.asarray(ts.minute) / 60.0
    temp_base = 24.0 + 6.0 * np.sin(np.pi * (hour - 6.0) / 12.0)  # peaked 12:00
    temp = temp_base - 3.0 * cloud + rng.normal(0, 0.5, len(ts))

    # PV cell temperature (NOCT-style): cell runs hot in sun.
    cell_temp = temp + (ghi / 800.0) * 25.0

    installations = generate_installations(rng)
    total_capacity_kw = installations["capacity_kw"].sum()

    # Per-installation style derate: tilt/azimuth mismatch factor vs ideal.
    # Assume ideal is tilt=20, azimuth=180; crude cosine-squared mismatch.
    tilt_mismatch = np.cos(np.radians(installations["tilt_deg"] - 20.0)) ** 2
    az_mismatch = np.cos(np.radians(installations["azimuth_deg"] - 180.0)) ** 2
    inst_perf = (0.92 + 0.08 * tilt_mismatch) * (0.90 + 0.10 * az_mismatch)

    # System-level PV power (kW):
    # P = capacity * (GHI/1000) * temp-derate * inverter/perf factor
    temp_derate = 1.0 - 0.004 * (cell_temp - 25.0)  # -0.4 %/deg C above 25
    perf = 0.85  # inverter + soiling + wiring losses
    pv_kw = (
        total_capacity_kw
        * (ghi / 1000.0)
        * np.clip(temp_derate, 0.5, 1.0)
        * perf
        * inst_perf.mean()
    )
    pv_kw = np.clip(pv_kw, 0.0, total_capacity_kw)

    # Feeder loads (kW): residential morning/evening peaks, commercial
    # daytime peak, plus weekly weekday/weekend factor and noise.
    loads = {}
    for feeder, peak in FEEDER_PEAK_LOAD_KW.items():
        n_res = int(((installations["feeder"] == feeder)
                     & (installations["customer_type"] == "residential")).sum())
        n_com = int(((installations["feeder"] == feeder)
                     & (installations["customer_type"] == "commercial")).sum())
        # Weight residential vs commercial contribution by fleet mix per feeder
        res_share = n_res / max(1, n_res + n_com)
        weekday = ts.dayofweek < 5

        res_shape = (
            0.55
            + 0.35 * np.exp(-0.5 * ((hour - 7.5) / 1.5) ** 2)   # morning peak
            + 0.55 * np.exp(-0.5 * ((hour - 19.5) / 2.0) ** 2)  # evening peak
        )
        com_shape = (
            0.30
            + 0.65 * np.exp(-0.5 * ((hour - 13.0) / 4.0) ** 2)  # daytime peak
        )
        shape = res_share * res_shape + (1 - res_share) * com_shape
        weekend_factor = np.where(weekday, 1.0, 0.85)
        noise = 1.0 + rng.normal(0, 0.04, len(ts))
        loads[feeder] = np.clip(peak * shape * weekend_factor * noise,
                                0.1, None)

    timeseries = pd.DataFrame({
        "timestamp": ts,
        "ghi_clear_wm2": np.round(ghi_clear, 1),
        "cloud_cover_sim": np.round(cloud, 3),
        "ghi_wm2": np.round(ghi, 1),
        "temp_air_c": np.round(temp, 1),
        "cell_temp_c": np.round(cell_temp, 1),
        "pv_kw": np.round(pv_kw, 1),
        "load_fdr01_kw": np.round(loads["FDR-01"], 1),
        "load_fdr02_kw": np.round(loads["FDR-02"], 1),
        "load_fdr03_kw": np.round(loads["FDR-03"], 1),
    })

    # Attribute PV per feeder proportionally to installed capacity per feeder.
    cap_by_feeder = installations.groupby("feeder")["capacity_kw"].sum()
    for feeder in FEEDERS:
        share = cap_by_feeder.get(feeder, 0.0) / total_capacity_kw
        # Normalize the ID for column names: "FDR-01" -> "fdr01"
        col_id = feeder_col(feeder)
        timeseries[f"pv_{col_id}_kw"] = np.round(pv_kw * share, 1)

    meta = {
        "n_installations": N_INSTALLATIONS,
        "feeders": FEEDERS,
        "total_capacity_kw": round(float(total_capacity_kw), 1),
        "interval_min": INTERVAL_MIN,
        "data_label": "SIMULATED DATA - engineering assumptions, "
                      "not real measurements",
        "location_note": "Bhubaneswar-like solar geometry (20.3 N, 85.8 E), "
                         "synthetic weather",
    }
    return {"timeseries": timeseries, "installations": installations,
            "meta": meta}


# ---------------------------------------------------------------------------
# Cached loader for Streamlit
# ---------------------------------------------------------------------------

def load_dataset(seed: int = SEED) -> dict:
    """Load with st.cache_data when running inside Streamlit.

    Falls back to a plain call outside Streamlit (tests, scripts).
    """
    try:
        import streamlit as st
        cached = st.cache_data(lambda s=seed: generate_dataset(seed=s))
        return cached(seed)
    except ImportError:
        return generate_dataset(seed=seed)
