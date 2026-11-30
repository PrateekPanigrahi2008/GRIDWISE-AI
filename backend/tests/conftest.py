"""Shared pytest fixtures: TestClient over the real (simulated) dataset.

The app state loads the seeded synthetic dataset once per test session;
every endpoint is exercised against it end-to-end.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent
# `src` lives at the project root; the `app` package lives in backend/.
# Order matters: backend/ must come first so `app` resolves to backend/app,
# not the project-root Streamlit app.py.
for path in (PROJECT_ROOT, str(BACKEND_DIR)):
    if path not in sys.path:
        sys.path.insert(0, path)

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client() -> TestClient:
    # TestClient context manager runs startup/shutdown events.
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def state():
    from app.state import get_state

    return get_state()
