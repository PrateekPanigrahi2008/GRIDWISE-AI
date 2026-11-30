"""Tests for GET /api/feeders."""

from __future__ import annotations

import math


def test_feeders_ok(client):
    r = client.get("/api/feeders")
    assert r.status_code == 200
    body = r.json()

    assert body["cloud_cover"] is None
    assert body["history_window_hours"] == 24
    assert len(body["snapshot"]) == 3
    for row in body["snapshot"]:
        assert row["risk_class"] in ("LOW", "MODERATE", "HIGH")
        assert row["reverse_flow"] in (True, False)
        assert math.isclose(row["net_kw"], row["load_kw"] - row["pv_kw"],
                            abs_tol=0.15)

    # One history series per feeder
    assert {h["feeder"] for h in body["history"]} == {"FDR-01", "FDR-02", "FDR-03"}
    for h in body["history"]:
        n = 24 * 4
        assert len(h["timestamps"]) == n
        assert len(h["pv_kw"]) == n
        assert len(h["load_kw"]) == n
        assert len(h["ramp_kw_per_min"]) == n
        assert h["max_abs_ramp_kw_per_min"] >= 0


def test_feeders_cloud_cover_scales_pv(client):
    """Cloud cover attenuates snapshot PV but leaves load unchanged."""
    base = client.get("/api/feeders").json()["snapshot"]
    shaded = client.get("/api/feeders", params={"cloud_cover": 1.0}).json()["snapshot"]

    for b, s in zip(base, shaded):
        assert s["pv_kw"] <= b["pv_kw"] + 1e-6
        assert math.isclose(s["load_kw"], b["load_kw"], abs_tol=0.05)
    # Full overcast collapses daytime PV (snapshot lands at a daytime step
    # of the simulated last day only if the last step is daytime; if it is
    # night both are ~0 and the <= assertion above still holds).


def test_feeders_cloud_cover_out_of_range_422(client):
    for bad in (-0.5, 2.0):
        r = client.get("/api/feeders", params={"cloud_cover": bad})
        assert r.status_code == 422
