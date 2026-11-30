"""Feeder monitoring endpoint (Streamlit 'Feeder Monitoring' page)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from ..schemas import FeedersResponse
from ..state import get_state
from ..services.gridwise import get_feeders

router = APIRouter(prefix="/api", tags=["feeders"])


@router.get("/feeders", response_model=FeedersResponse)
def feeders(
    cloud_cover: float | None = Query(
        default=None,
        ge=0.0,
        le=1.0,
        description="Optional simulated cloud cover applied to the "
                    "snapshot PV (0.0–1.0). Omit for dataset conditions.",
    ),
) -> FeedersResponse:
    try:
        return FeedersResponse(**get_feeders(get_state(), cloud_cover))
    except HTTPException:
        raise
    except Exception as exc:  # pragma: no cover - defensive
        raise HTTPException(status_code=500, detail="Internal error") from exc
