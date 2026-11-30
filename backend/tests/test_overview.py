"""Tests for GET /api/overview."""

from __future__ import annotations

import math


def test_overview_ok(client):
    r = client.get("/api/overview")
    assert r.status_code == 200
    body = r.json()

    # Honest labelling: the "current" values must be tied to the latest
    # simulated dataset step, not presented as live telemetry.
    assert "latest_dataset_step" in body
    latest = body["latest_dataset_step"]
    assert latest["timestamp"] == body["history"][-1]["timestamp"]
    assert isinstance(latest["is_daytime"], bool)
    assert latest["ghi_clear_wm2"] >= 0

    # Core metrics present and sane
    assert body["installed_capacity_kw"] > 0
    assert 0 <= body["current_pv_kw"] <= body["installed_capacity_kw"]
    assert 0 <= body["current_capacity_pct"] <= 100
    assert body["n_installations"] == 100
    assert body["n_feeders"] == 3
    assert body["grid_risk_status"] in ("LOW", "MODERATE", "HIGH")
    assert body["feeders_high_risk"] + body["feeders_moderate_risk"] <= 3

    # Fleet composition covers both customer types
    types = {row["customer_type"] for row in body["fleet_composition"]}
    assert types == {"residential", "commercial"}
    total_fleet_cap = sum(row["capacity_kw"] for row in body["fleet_composition"])
    assert math.isclose(total_fleet_cap, body["installed_capacity_kw"], rel_tol=0.01)

    # Capacity by feeder sums to installed capacity
    assert math.isclose(
        sum(body["capacity_by_feeder"].values()),
        body["installed_capacity_kw"], rel_tol=0.01)

    # Feeder snapshot: 3 rows, valid risk classes, net = load - pv
    snap = body["feeder_snapshot"]
    assert len(snap) == 3
    for row in snap:
        assert row["risk_class"] in ("LOW", "MODERATE", "HIGH")
        assert math.isclose(row["net_kw"], row["load_kw"] - row["pv_kw"],
                            abs_tol=0.15)

    # History: 48 h of 15-min points
    assert len(body["history"]) == 48 * 4

    # Simulated-data disclaimer preserved
    assert "SIMULATED" in body["meta"]["data_label"]
    assert "SIMULATED" in body["disclaimer"]


def test_overview_forecast_fields(client):
    body = client.get("/api/overview").json()
    assert body["forecast_avg_kw"] >= 0
    assert math.isclose(
        body["forecast_delta_kw"],
        body["forecast_avg_kw"] - body["current_pv_kw"], abs_tol=0.15)
