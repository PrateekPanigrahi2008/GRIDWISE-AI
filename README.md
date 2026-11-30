# 🔆 GRIDWISE AI — Phase 1 Prototype

**Cloud-Aware Predictive Distribution Grid Intelligence**
*Predict the cloud. Forecast the power. Protect the grid.*

A hackathon prototype demonstrating how changing cloud conditions affect
rooftop solar generation, feeder-level power balance and distribution-grid
risk screening.

> ⚠️ **All data in this project is SIMULATED** — generated from documented
> engineering assumptions and Bhubaneswar-like solar geometry. It does not
> represent real measurements, and the voltage-risk indicators are
> illustrative screening heuristics, not actual voltage predictions.

## Features

| Page | What it shows |
|---|---|
| **Overview** | Executive dashboard: capacity, generation, forecast, fleet, feeder risk status |
| **Solar Forecasting** | Trained scikit-learn model, next 6 × 15-min forecast, baselines, honest hold-out metrics |
| **Cloud Simulator** | Slider-driven cloud events → generation change, ramp kW/min, forecast + feeder risk updates |
| **Feeder Monitoring** | Per-feeder PV / load / net balance, reverse-flow flag, screening risk class |
| **Intervention Replay** | Counterfactual export-cap scenario vs baseline, curtailed energy |

## Setup (Windows, Python 3.11+)

```bat
cd C:\Users\prppa\OneDrive\Desktop\GRIDWISE-AI
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Run

```bat
streamlit run app.py
```

Opens at `http://localhost:8501`. Works fully offline.

## Run tests

```bat
pytest tests\ -v
```

## Project structure

```
GRIDWISE-AI/
├── app.py                    # Streamlit application
├── requirements.txt
├── README.md
├── src/
│   ├── __init__.py
│   ├── data_generator.py     # physics-based synthetic engine (100 installs, 3 feeders)
│   ├── forecasting.py        # feature builder + HistGradientBoosting forecaster
│   ├── cloud_simulator.py    # cloud slider → generation/ramp recompute
│   ├── feeder_engine.py      # net balance, reverse flow, screening risk
│   ├── intervention.py       # export-cap counterfactual replay
│   ├── metrics.py            # MAE/RMSE/MAPE/skill score
│   └── theme.py              # dark Plotly theme
└── tests/
    ├── test_data_generator.py
    └── test_forecasting.py
```

## Manual test checklist (record these for the PPT demo)

1. **Overview** — all six executive metrics render; grid-risk status changes when the sidebar cloud slider moves.
2. **Solar Forecasting** — metrics appear (do NOT present as real-world performance); forecast chart shows history, ML forecast and persistence; skill vs persistence is positive.
3. **Cloud Simulator** — drag sidebar slider to 0.0 → generation/risk rise; drag to 1.0 → generation collapses, ramp goes strongly negative, feeder risk classes escalate; "SIMULATED" labels visible.
4. **Feeder Monitoring** — three feeders each show PV/load/net/reverse-flow/risk; net-balance bars go negative (export) around midday.
5. **Intervention Replay** — lowering the export cap increases curtailed energy and reduces export; daily curtailment chart updates.
6. **Determinism** — restart the app: same numbers appear (seeded RNG).

## Engineering assumptions (selected)

- 100 installations, 3 feeders; commercial 20–80 kW, residential 3–10 kW PV.
- PV model: GHI-based with −0.4 %/°C temperature derate, 0.85 lumped system performance.
- Cloud attenuation: `T = 1 − 0.75·cover^1.5`.
- Feeder rating ≈ 1.5× peak load; export limit = 40% of rating; voltage screen at 25% of rating (illustrative).
- Forecast horizon 90 min; future weather assumed known (perfect-NWP assumption, labelled in UI).
- 30 days of 15-min data, seed 42 → ~2,880 rows; trains in seconds.
