"""Application state singleton: dataset + forecaster loaded once at startup."""

from __future__ import annotations

from .services.gridwise import AppState

_state: AppState | None = None


def get_state() -> AppState:
    """Lazily create and cache the AppState (dataset + trained model)."""
    global _state
    if _state is None:
        _state = AppState()
        _state.load()
    return _state
