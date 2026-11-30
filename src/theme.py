"""Shared Plotly theme helpers for the GRIDWISE dark energy-grid look."""

from __future__ import annotations

import plotly.graph_objects as go
import plotly.io as pio

# Dark energy-grid palette
BG = "#0e1117"
PANEL = "#1a1f2b"
GRID = "#2a3140"
TEXT = "#e8ecf1"
ACCENT = "#ffb020"       # solar amber
SOLAR = "#ff9f1c"
LOAD = "#4cc9f0"
NET = "#f25c54"
GREEN = "#2ec4b6"
RED = "#e63946"
YELLOW = "#f4d35e"

TEMPLATE = "plotly_dark"


def apply_theme() -> None:
    pio.templates.default = TEMPLATE


def style_fig(fig: go.Figure, height: int = 420) -> go.Figure:
    """Apply consistent dark styling to any figure."""
    fig.update_layout(
        template=TEMPLATE,
        paper_bgcolor=PANEL,
        plot_bgcolor=PANEL,
        font=dict(color=TEXT, size=13),
        height=height,
        margin=dict(l=40, r=30, t=40, b=40),
        legend=dict(orientation="h", yanchor="bottom", y=1.02,
                    xanchor="left", x=0),
    )
    fig.update_xaxes(gridcolor=GRID, zerolinecolor=GRID)
    fig.update_yaxes(gridcolor=GRID, zerolinecolor=GRID)
    return fig


RISK_COLORS = {"LOW": GREEN, "MODERATE": YELLOW, "HIGH": RED}
