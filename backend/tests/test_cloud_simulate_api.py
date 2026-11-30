"""Tests for POST /api/cloud-simulate."""

from __future__ import annotations

import math


def _post(client, **payload):
    return client.post("/api/cloud-simulate", json=payload)


def test_cloud_simulate_defaults_ok(client):
    r = _post(client, cloud_cover=0.5)
    assert r.status_code == 200
    body = r.json()

    impact = body["impact"]
    assert 0.0 <= impact["cloud_cover"] <= 1.0
    assert impact["is_daytime"] is True  # default anchors at peak solar
    assert impact["ghi_sim_wm2"] < impact["ghi_clear_wm2"]  # cloud attenuates
    assert 0 <= impact["pv_sim_kw"] <= body["meta"]["total_capacity_kw"]

    # 6-step forecast traces are aligned
    assert len(body["forecast_baseline_kw"]) == 6
    assert len(body["forecast_cloud_kw"]) == 6
    assert len(body["forecast_timestamps"]) == 6

    # History ends at the simulation moment
    assert body["history"][-1]["timestamp"] == impact["timestamp"]

    # Feeder snapshot present, 3 rows
    assert len(body["feeder_snapshot"]) == 3


def test_cloud_simulate_clear_vs_overcast(client):
    """Extreme slider positions reproduce the Streamlit demo behaviour."""
    clear = _post(client, cloud_cover=0.0).json()["impact"]
    dark = _post(client, cloud_cover=1.0).json()["impact"]

    # Clear sky: simulated GHI ~ clear-sky GHI (full transmittance).
    assert math.isclose(clear["ghi_sim_wm2"], clear["ghi_clear_wm2"],
                        rel_tol=1e-6)
    assert dark["pv_sim_kw"] < clear["pv_sim_kw"]
    assert dark["ramp_kw_per_min"] < clear["ramp_kw_per_min"]


def test_cloud_simulate_day_and_time(client):
    r = _post(client, cloud_cover=0.3, day="2026-01-10", time="12:00")
    assert r.status_code == 200
    body = r.json()
    assert body["impact"]["timestamp"].startswith("2026-01-10T12:00")
    assert body["impact"]["is_daytime"] is True


def test_cloud_simulate_night_warning(client):
    r = _post(client, cloud_cover=0.3, day="2026-01-10", time="00:00")
    assert r.status_code == 200
    body = r.json()
    assert body["impact"]["is_daytime"] is False
    assert body["warning"] is not None
    assert "night" in body["warning"].lower()
    assert body["impact"]["pv_sim_kw"] == 0


def test_cloud_simulate_unknown_day_404(client):
    r = _post(client, cloud_cover=0.3, day="1999-01-01")
    assert r.status_code == 404
    assert "1999-01-01" in r.json()["detail"]


def test_cloud_simulate_unknown_time_404(client):
    r = _post(client, cloud_cover=0.3, day="2026-01-10", time="12:07")
    assert r.status_code == 404
    assert "12:07" in r.json()["detail"]


def test_cloud_simulate_out_of_range_cloud_422(client):
    for bad in (-0.1, 1.5):
        r = _post(client, cloud_cover=bad)
        assert r.status_code == 422


def test_cloud_simulate_missing_body_422(client):
    r = client.post("/api/cloud-simulate", json={})
    assert r.status_code == 422


def test_cloud_simulate_change_pct_none_at_night(client):
    """change_pct is NaN at night (pv_now ~ 0) and must serialize as null."""
    body = _post(client, cloud_cover=0.5, day="2026-01-10", time="00:00").json()
    assert body["impact"]["change_pct"] is None
