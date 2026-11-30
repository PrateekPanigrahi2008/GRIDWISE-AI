"""Tests for GET /api/health."""

from __future__ import annotations


def test_health_ok(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["service"] == "gridwise-api"
    assert body["version"] == "0.2.0"
