# 🔆 GRIDWISE AI
## Cloud-Aware Predictive Distribution Grid Intelligence

**Predict the cloud. Forecast the power. Protect the grid.**

GRIDWISE AI is a prototype platform designed to demonstrate how changing cloud conditions affect rooftop solar generation, feeder-level power balance and distribution-grid risk screening.

The project explores how forecasting, cloud-impact simulation and feeder monitoring can help improve visibility into distribution networks with increasing rooftop solar penetration.

> ⚠️ **Prototype data disclaimer:** All project data is simulated using documented engineering assumptions and Bhubaneswar-like solar geometry. It does not represent real measurements or live grid telemetry. Voltage-risk indicators are illustrative screening heuristics, not actual voltage predictions, statutory violations or operational directives.

---

## 🚀 Core Features

| Module | Description |
|---|---|
| **Executive Overview** | Dashboard showing installed capacity, solar generation, forecasts, fleet composition and feeder status. |
| **Solar Forecasting** | Machine-learning-based generation forecasting with persistence baselines and hold-out performance metrics. |
| **Cloud Impact Simulator** | Simulates different cloud-cover conditions and their effects on solar generation, irradiance and generation ramps. |
| **Feeder Monitoring** | Feeder-wise generation history, capacity utilisation, ramp exposure and illustrative screening indicators. |
| **Intervention Replay** | Backend counterfactual export-cap simulation to explore potential generation curtailment and export changes. |

## 🏗️ Technology Stack

**Frontend**
- React
- TypeScript
- Vite
- Tailwind CSS
- Recharts
- Lucide React

**Backend**
- Python
- FastAPI
- Pandas
- NumPy
- Scikit-learn

**Original prototype**
- Streamlit
- Plotly

## 🧠 System Architecture

```text
                 GRIDWISE AI
                      |
             React + TypeScript
                      |
                REST API
                      |
                FastAPI Backend
                      |
          Solar & Grid Intelligence
                      |
       +--------------+--------------+
       |              |              |
   Forecasting   Cloud Simulation  Feeder Engine
       |              |              |
       +--------------+--------------+
                      |
             Synthetic Solar Dataset
```

The React frontend communicates with the FastAPI backend through REST endpoints. The backend connects the existing Python-based solar generation, forecasting, cloud simulation and feeder-analysis logic.

## 📊 Engineering Assumptions

- 100 rooftop solar installations across 3 distribution feeders.
- Commercial PV installations: 20–80 kW.
- Residential PV installations: 3–10 kW.
- GHI-based solar generation model.
- Temperature derating: −0.4% per °C.
- Lumped system performance factor: 0.85.
- Cloud attenuation: `T = 1 − 0.75 × cover^1.5`.
- Forecast horizon: 90 minutes.
- Dataset: 30 days of 15-minute intervals, seed 42.
- Future weather is assumed known for the forecasting experiment (perfect-NWP assumption).

These are prototype modelling assumptions, not validated operational grid parameters.

## 💻 Getting Started

### Prerequisites

- Python 3.11 or newer
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/PrateekPanigrahi2008/GRIDWISE-AI.git
cd GRIDWISE-AI
```

### 2. Start the FastAPI backend

```powershell
cd backend

python -m venv .venv
.\.venv\Scripts\activate

pip install -r requirements.txt

python -m uvicorn app.main:app --reload --port 8000
```

Backend API: `http://localhost:8000`

API documentation: `http://localhost:8000/docs`

### 3. Start the React frontend

Open another terminal:

```powershell
cd frontend

npm install
npm run dev
```

Frontend: `http://localhost:5173`

Keep both servers running while using the full-stack prototype.

## 🧪 Testing

### Backend tests

From the `backend` directory:

```powershell
python -m pytest -q
```

### Frontend production build

From the `frontend` directory:

```powershell
npm run build
```

## 📁 Project Structure

```text
GRIDWISE-AI/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── services/
│   │   └── state.py
│   ├── tests/
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── pages/
│   │   └── ...
│   ├── package.json
│   └── vite.config.ts
│
├── src/
│   ├── data_generator.py
│   ├── forecasting.py
│   ├── cloud_simulator.py
│   ├── feeder_engine.py
│   ├── intervention.py
│   ├── metrics.py
│   └── theme.py
│
├── tests/
├── app.py
├── requirements.txt
├── README.md
└── .gitignore
```

## 🔌 Backend API

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Backend health status |
| `/api/overview` | GET | Executive dashboard data |
| `/api/forecast` | GET | Solar generation forecast |
| `/api/cloud-simulate` | POST | Cloud-impact simulation |
| `/api/feeders` | GET | Feeder monitoring data |
| `/api/intervention` | POST | Export-cap intervention simulation |

## 🔬 Original Streamlit Prototype

The original standalone Python prototype is retained in the repository.

To run it separately:

```powershell
pip install -r requirements.txt
streamlit run app.py
```

It opens at `http://localhost:8501`.

## 🔭 Future Scope

- Integration with real-time rooftop solar telemetry.
- Weather API and satellite/cloud data integration.
- Improved forecasting using real operational datasets.
- User authentication and role-based access.
- Persistent simulation history and database integration.
- Advanced grid analytics and operator decision support.
- Deployment for larger distribution-network environments.

## ⚠️ Limitations

GRIDWISE AI is currently a demonstration prototype. It uses synthetic data and simplified engineering assumptions. Its outputs must not be interpreted as live distribution-grid measurements, validated voltage forecasts or recommendations for operating real electrical infrastructure.

## 👨‍💻 Project

**GRIDWISE AI — Cloud-Aware Predictive Distribution Grid Intelligence**

Developed as a hackathon prototype exploring renewable energy forecasting and smart distribution-grid intelligence.