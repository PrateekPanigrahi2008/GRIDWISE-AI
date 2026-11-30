"""Overview endpoint: executive dashboard metrics (Streamlit 'Overview' page)."""

from __future__ import annotations

from fastapi import APIRouter

from ..schemas import OverviewResponse
from ..state import get_state
from ..services.gridwise import get_overview

router = APIRouter(prefix="/api", tags=["overview"])


@router.get("/overview", response_model=OverviewResponse)
def overview() -> OverviewResponse:
    return OverviewResponse(**get_overview(get_state()))
