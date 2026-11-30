"""Forecast endpoint: hold-out metrics + next-90-min forecast
(Streamlit 'Solar Forecasting' page)."""

from __future__ import annotations

from fastapi import APIRouter

from ..schemas import ForecastResponse
from ..state import get_state
from ..services.gridwise import get_forecast

router = APIRouter(prefix="/api", tags=["forecast"])


@router.get("/forecast", response_model=ForecastResponse)
def forecast() -> ForecastResponse:
    return ForecastResponse(**get_forecast(get_state()))
