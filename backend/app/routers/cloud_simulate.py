"""Cloud simulator endpoint (Streamlit 'Cloud Simulator' page)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..schemas import CloudSimulateRequest, CloudSimulateResponse
from ..state import get_state
from ..services.gridwise import NotFoundError, cloud_simulate

router = APIRouter(prefix="/api", tags=["cloud-simulate"])


@router.post("/cloud-simulate", response_model=CloudSimulateResponse)
def cloud_simulate_endpoint(body: CloudSimulateRequest) -> CloudSimulateResponse:
    try:
        result = cloud_simulate(get_state(), body.cloud_cover,
                                body.day, body.time)
    except NotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return CloudSimulateResponse(**result)
