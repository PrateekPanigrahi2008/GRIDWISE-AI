# GRIDWISE AI — Frontend (React + Vite + TypeScript)

Future replacement for the Streamlit UI. Module 1 contains only the
scaffold and a backend-connectivity placeholder page.

## Run (development)

```bat
cd C:\Users\prppa\OneDrive\Desktop\GRIDWISE-AI\frontend
npm install
npm run dev
```

Opens at `http://localhost:5173`. Requests to `/api/*` are proxied to the
FastAPI backend at `http://127.0.0.1:8000` (see `vite.config.ts`).

## Layout

```
frontend/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.tsx
    └── App.tsx        # placeholder page (health-check against backend)
```
