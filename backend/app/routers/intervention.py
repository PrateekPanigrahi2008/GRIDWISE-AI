"""Intervention replay endpoint (Streamlit 'Intervention Replay' page)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..schemas import InterventionRequest, InterventionResponse
from ..state import get_state
from ..services.gridwise import NotFoundError, run_intervention

router = APIRouter(prefix="/api", tags=["intervention"])


@router.post("/intervention", response_model=InterventionResponse)
def intervention(body: InterventionRequest) -> InterventionResponse:
    try:
        result = run_intervention(get_state(), body.feeder,
                                  body.cap_kw, body.stress_test)
    except NotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return InterventionResponse(**result)
