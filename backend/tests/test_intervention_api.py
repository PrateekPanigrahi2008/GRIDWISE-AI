"""Tests for POST /api/intervention."""

from __future__ import annotations

import math

REPLAY_LEN = 7 * 24 * 4  # 7-day replay window in the response


def _post(client, **payload):
    return client.post("/api/intervention", json=payload)


def test_intervention_default_cap(client):
    """Omitting cap_kw applies the documented 40%-of-rating policy."""
    r = _post(client, feeder="FDR-01")
    assert r.status_code == 200
    body = r.json()
    assert body["feeder"] == "FDR-01"
    assert body["stress_test"] is False
    assert body["rating_kw"] == 1350.0  # 900 peak x 1.5 (documented)
    assert math.isclose(body["cap_kw"], body["rating_kw"] * 0.4, rel_tol=0.01)

    cmp = body["comparison"]
    assert cmp["energy_accepted_B_kwh"] <= cmp["energy_accepted_A_kwh"]
    assert cmp["energy_curtailed_kwh"] >= 0
    assert 0 <= cmp["export_reduction_pct"] <= 100
    assert 0 <= cmp["solar_utilisation_B_pct"] <= 100

    assert len(body["replay"]) == REPLAY_LEN
    assert len(body["daily_curtailment"]) >= 28  # ~30 simulated days

    # Point-level physics: accepted <= min(baseline, load + cap)
    for p in body["replay"]:
        assert p["pv_accepted_kw"] <= p["pv_baseline_kw"] + 1e-6
        assert p["pv_accepted_kw"] <= p["load_kw"] + body["cap_kw"] + 1e-6
        assert p["pv_curtailed_kw"] >= 0

    assert "SIMULATED" in body["disclaimer"]


def test_intervention_lower_cap_increases_curtailment(client):
    """Core demo behaviour: lowering the cap increases curtailed energy.

    Run in the stress-test scenario — in the normal scenario Phase-1 data
    never exports (per-feeder PV < load), so curtailment is 0 at any cap.
    """
    high = _post(client, feeder="FDR-02", cap_kw=800, stress_test=True).json()
    low = _post(client, feeder="FDR-02", cap_kw=100, stress_test=True).json()
    assert low["comparison"]["energy_curtailed_kwh"] > \
        high["comparison"]["energy_curtailed_kwh"]
    assert low["comparison"]["solar_utilisation_B_pct"] < \
        high["comparison"]["solar_utilisation_B_pct"]


def test_intervention_normal_scenario_no_export(client):
    """Documented Phase-1 property: no reverse export in the normal
    scenario, so the baseline cap curtails nothing."""
    body = _post(client, feeder="FDR-01").json()
    assert body["comparison"]["export_energy_A_kwh"] == 0.0
    assert body["comparison"]["energy_curtailed_kwh"] == 0.0


def test_intervention_stress_test(client):
    """Stress scenario: PV x3, load x0.55 — preserved from Phase 1."""
    r = _post(client, feeder="FDR-03", cap_kw=200, stress_test=True)
    assert r.status_code == 200
    body = r.json()
    assert body["stress_test"] is True
    cmp = body["comparison"]
    # Stress test must create meaningful curtailment (documented behaviour)
    assert cmp["energy_curtailed_kwh"] > 0


def test_intervention_stress_more_severe_than_normal(client):
    normal = _post(client, feeder="FDR-03", cap_kw=200).json()
    stress = _post(client, feeder="FDR-03", cap_kw=200, stress_test=True).json()
    assert stress["comparison"]["energy_curtailed_kwh"] > \
        normal["comparison"]["energy_curtailed_kwh"]


def test_intervention_unknown_feeder_404(client):
    r = _post(client, feeder="FDR-99")
    assert r.status_code == 404
    assert "FDR-99" in r.json()["detail"]


def test_intervention_negative_cap_422(client):
    r = _post(client, feeder="FDR-01", cap_kw=-5)
    assert r.status_code == 422


def test_intervention_unknown_feeder_field_422(client):
    """Missing feeder field -> pydantic validation error."""
    r = client.post("/api/intervention", json={"cap_kw": 100})
    assert r.status_code == 422
