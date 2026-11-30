# GRIDWISE AI — Backend (FastAPI)

FastAPI wrapper around the existing simulation modules in `../src/`.
No logic is duplicated here: data generation, forecasting, cloud simulation,
feeder analysis and intervention replay all come from the Phase-1 modules.

## Run (development)

```bat
cd C:\Users\prppa\OneDrive\Desktop\GRIDWISE-AI\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Interactive API docs: `http://localhost:8000/docs`

## Layout

```
backend/
├── requirements.txt
├── app/
│   ├── main.py        # FastAPI app, CORS, health endpoint
│   ├── routers/       # API route modules (added in later modules)
│   └── services/      # wrappers over src/ logic (added in later modules)
```

## Conventions

- All routes live under the `/api` prefix.
- The `src/` package is imported from the project root; `app/main.py`
  adds the project root to `sys.path` so the backend can run from anywhere.
- Simulated-data disclaimers must be preserved in API responses
  (the `meta` from `load_dataset()` carries the labels).
