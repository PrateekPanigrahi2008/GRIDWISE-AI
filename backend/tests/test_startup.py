"""Startup / lifespan initialization tests.

These verify that dataset + forecaster load exactly once, before the
server starts accepting requests, and that the cached state is reused
(not re-created) for every request.
"""

from __future__ import annotations

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.gridwise import AppState
from app.state import get_state


@pytest.fixture()
def fresh_state(monkeypatch):
    """Point app.state._state at a brand-new, unloaded AppState so the
    lifespan startup path genuinely triggers a (counted) load."""
    import app.state as state_mod

    counter = {"loads": 0}
    original_load = AppState.load

    def counting_load(self):
        counter["loads"] += 1
        return original_load(self)

    monkeypatch.setattr(state_mod, "_state", None)
    monkeypatch.setattr(AppState, "load", counting_load)
    return counter


def test_lifespan_loads_state_before_requests(fresh_state):
    """TestClient's context manager runs lifespan startup; by the time a
    request is served, the state must already be loaded (1 load)."""
    with TestClient(app) as client:
        assert fresh_state["loads"] == 1  # loaded during startup
        r = client.get("/api/overview")
        assert r.status_code == 200
        # No additional load happened to serve the request
        assert fresh_state["loads"] == 1


def test_state_loaded_exactly_once_across_requests(fresh_state):
    """Multiple requests share one initialization."""
    with TestClient(app) as client:
        for _ in range(4):
            assert client.get("/api/forecast").status_code == 200
        assert fresh_state["loads"] == 1


def test_get_state_returns_same_instance():
    """get_state() is the singleton accessors used by all routers."""
    a = get_state()
    b = get_state()
    assert a is b


def test_startup_failure_blocks_requests(monkeypatch):
    """If initialization fails, the app must not serve requests."""
    import app.state as state_mod

    # Force a fresh state so the lifespan startup path actually runs load().
    monkeypatch.setattr(state_mod, "_state", None)
    with patch.object(AppState, "load",
                      side_effect=RuntimeError("boom")):
        with pytest.raises(RuntimeError):
            with TestClient(app):
                pass  # lifespan startup raises before serving


def test_forecaster_ready_after_startup():
    """After startup the model is trained and metrics populated."""
    s = get_state()
    assert s.forecaster.model is not None
    assert s.forecaster.test_metrics_ is not None
    assert s.forecaster.test_metrics_["n_test"] == 576
