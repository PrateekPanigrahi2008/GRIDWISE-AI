"""GRIDWISE AI backend — FastAPI application (Module 2: backend integration).

Wraps the Phase-1 simulation modules in the project-root `src/` package.
All simulation logic lives in `src/`; this app only orchestrates and
serialises.
"""

from __future__ import annotations

import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path

# Make the project-root `src` package importable regardless of the
# directory uvicorn is launched from.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .routers import cloud_simulate, feeders, forecast, intervention, overview
from .state import get_state


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the simulated dataset and train the forecaster exactly once,
    before the server starts accepting requests."""
    started = time.perf_counter()
    state = get_state()  # load: dataset + forecaster training
    elapsed = time.perf_counter() - started
    print(
        f"[GRIDWISE] startup: dataset {len(state.df)} rows, "
        f"forecaster trained in {elapsed:.2f}s "
        f"(latest simulated step {state.latest_timestamp})",
        flush=True,
    )
    yield


app = FastAPI(
    title="GRIDWISE AI API",
    description=(
        "Cloud-aware predictive distribution grid intelligence — "
        "all data is SIMULATED. Voltage-risk indicators are illustrative "
        "screening heuristics, not actual voltage predictions."
    ),
    version="0.2.1",
    lifespan=lifespan,
)

# Vite dev server (5173) and common local origins.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(overview.router)
app.include_router(forecast.router)
app.include_router(cloud_simulate.router)
app.include_router(feeders.router)
app.include_router(intervention.router)


# ---------------------------------------------------------------------------
# Error handling
# ---------------------------------------------------------------------------

@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    """Pydantic validation failures -> 422 with a readable message."""
    errors = exc.errors()
    for err in errors:
        err.pop("url", None)
    return JSONResponse(
        status_code=422,
        content={"detail": errors},
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Catch-all: never leak stack traces; log to stderr instead."""
    import traceback

    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "gridwise-api", "version": "0.2.0"}
