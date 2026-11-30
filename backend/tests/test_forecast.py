"""Tests for GET /api/forecast."""

from __future__ import annotations

import math


def test_forecast_ok(client):
    r = client.get("/api/forecast")
    assert r.status_code == 200
    body = r.json()

    # Honest hold-out metrics present
    assert body["mae_kw"] >= 0
    assert body["rmse_kw"] >= body["mae_kw"] - 1e-9
    assert body["n_train"] > 0 and body["n_test"] > 0
    assert body["n_train"] + body["n_test"] == 2880  # 30 days x 96 steps
    assert math.isclose(body["n_train"] / 2880, 0.8, abs_tol=0.01)

    # MAPE / skill may be None if NaN, otherwise numeric
    assert body["mape_daylight_pct"] is None or body["mape_daylight_pct"] >= 0
    assert body["skill_vs_persistence"] is None or \
        -1 <= body["skill_vs_persistence"] <= 1

    # Baselines include persistence, clear_sky and the ML model
    names = {b["name"] for b in body["baselines"]}
    assert {"persistence", "clear_sky", "ml_model"} <= names
    ml = next(b for b in body["baselines"] if b["name"] == "ml_model")
    assert math.isclose(ml["mae_kw"], body["mae_kw"], abs_tol=0.05)
    # The UI promises positive skill vs persistence — model should beat it
    pers = next(b for b in body["baselines"] if b["name"] == "persistence")
    assert ml["mae_kw"] < pers["mae_kw"]

    # Next 6 x 15-min forecast with increasing timestamps
    assert len(body["forecast"]) == 6
    ts = [p["timestamp"] for p in body["forecast"]]
    assert ts == sorted(ts)
    assert all(p["prediction_kw"] >= 0 for p in body["forecast"])

    # History: last 24 h
    assert len(body["history"]) == 96

    # Perfect-NWP assumption is labelled
    assert "perfect-NWP" in body["assumption_note"]


def test_forecast_timestamps_follow_dataset_end(client, state):
    body = client.get("/api/forecast").json()
    last_hist = state.df["timestamp"].iloc[-1]
    first_fc = body["forecast"][0]["timestamp"]
    assert first_fc > last_hist.isoformat()
