"""Feeder-level risk monitoring for GRIDWISE AI.

Phase 1 contains NO real power-flow engine. The "voltage-risk
screening" here is an ILLUSTRATIVE heuristic based on net injection
relative to feeder rating - it is not an actual voltage prediction and
must not be read as a statutory violation finding.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .data_generator import FEEDERS, FEEDER_PEAK_LOAD_KW, feeder_col

# Engineering assumptions (documented, illustrative):
#   - Feeder thermal rating roughly 1.5x its peak load (typical margin).
#   - Export (reverse-flow) limit: 40% of feeder rating.
#   - Voltage-rise screening: net export above 25% of rating flags risk.
FEEDER_RATING_KW = {f: FEEDER_PEAK_LOAD_KW[f] * 1.5 for f in FEEDERS}
EXPORT_LIMIT_FRAC = 0.40
VOLTAGE_SCREEN_FRAC = 0.25


def feeder_snapshot(df: pd.DataFrame, pv_by_feeder: dict[str, float],
                    load_by_feeder: dict[str, float]) -> pd.DataFrame:
    """One-row-per-feeder snapshot: PV, load, net balance, risk class."""
    rows = []
    for feeder in FEEDERS:
        pv = float(pv_by_feeder.get(feeder, 0.0))
        load = float(load_by_feeder.get(feeder, 0.0))
        net = load - pv  # positive = importing from grid, negative = exporting
        rating = FEEDER_RATING_KW[feeder]
        export_limit = rating * EXPORT_LIMIT_FRAC
        export = max(0.0, -net)

        reverse_flow = export > 1.0  # >1 kW net export counts as reverse flow
        voltage_screen = export > rating * VOLTAGE_SCREEN_FRAC

        # Risk classification (illustrative screening rules)
        if voltage_screen or export > export_limit:
            risk = "HIGH"
        elif reverse_flow or pv > 0.6 * rating:
            risk = "MODERATE"
        else:
            risk = "LOW"

        rows.append({
            "Feeder": feeder,
            "PV generation (kW)": round(pv, 1),
            "Estimated load (kW)": round(load, 1),
            "Net balance (kW)": round(net, 1),
            "Feeder rating (kW, assumed)": rating,
            "Export limit (kW, assumed)": round(export_limit, 1),
            "Est. export (kW)": round(export, 1),
            "Reverse power flow": "YES" if reverse_flow else "no",
            "Voltage-risk screening": "FLAGGED (illustrative)"
                                      if voltage_screen else "clear",
            "Risk class": risk,
        })
    return pd.DataFrame(rows)


def current_feeder_state(df: pd.DataFrame,
                         cloud_cover: float | None = None) -> pd.DataFrame:
    """Snapshot from the latest timestep, optionally scaled by the cloud
    simulator's attenuation (keeps feeder page consistent with slider)."""
    last = df.iloc[-1]
    factor = 1.0
    if cloud_cover is not None:
        ghi_clear = last["ghi_clear_wm2"]
        ghi_sim = ghi_clear * (1.0 - 0.75 * cloud_cover ** 1.5)
        factor = ghi_sim / ghi_clear if ghi_clear > 5.0 else 0.0

    pv_by_feeder = {}
    load_by_feeder = {}
    for feeder in FEEDERS:
        col_id = feeder_col(feeder)
        pv_by_feeder[feeder] = float(last[f"pv_{col_id}_kw"]) * factor
        load_by_feeder[feeder] = float(last[f"load_{col_id}_kw"])
    return feeder_snapshot(df, pv_by_feeder, load_by_feeder)


def feeder_ramp_series(df: pd.DataFrame, feeder: str) -> pd.Series:
    """PV ramp rate (kW/min) time series for a feeder."""
    col_id = feeder_col(feeder)
    pv = df[f"pv_{col_id}_kw"].to_numpy(dtype=float)
    return pd.Series(np.diff(pv) / 15.0,
                     index=df["timestamp"].iloc[1:])


def feeder_headline_stats(df: pd.DataFrame, feeder: str) -> dict:
    """Small summary dict for gauge/card display."""
    snap = current_feeder_state(df)
    row = snap[snap["Feeder"] == feeder].iloc[0]
    return row.to_dict()
