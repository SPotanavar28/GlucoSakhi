# GlucoSakhi (ग्लाइको सखी)

> **"A Little Care, A Better Understanding."**

GlucoSakhi is a MATLAB-powered, accessibility-first personal blood glucose tracking and analysis web application built for both non-technical/elderly users (**Simple Mode**, English & Kannada with browser `SpeechSynthesis` voice readout) and caregivers or clinicians (**Detailed Mode** with full MATLAB analytical outputs and downloadable PDF/CSV reports).

---

## Architecture

```text
Patient Input
    │
    ▼
React + TypeScript + Tailwind + Recharts Frontend (localStorage-first)
    │
    ▼
FastAPI REST Backend (backend/main.py, backend/api/routes.py)
    │
    ▼
MATLAB Bridge (backend/matlab_bridge.py)
    │  ├── Live Mode: matlab.engine (MATLAB Engine API for Python)
    │  └── Batch Mode: matlab -batch / offline JSON import
    ▼
MATLAB R2022b+ Analytical Modules (matlab/*.m)
    │
    ▼
JSON Results ──► React Dashboard, 4 Accessible Charts & PDF/CSV Reports
```

### Strict Computational Integrity
- **All** statistical calculations (`mean`, `median`, sample variance with `N-1` DoF, standard deviation, min/max, reading-based centered moving average, OLS linear regression over elapsed days, context summaries, daily averages, and recorded-reading target percentages) are performed exclusively in **MATLAB** (`matlab/*.m`).
- JavaScript and Python **never** compute fallback or synthetic statistics. If MATLAB Engine API and the `matlab` executable are unavailable on the host machine, `/api/analyze` returns HTTP `503` (`MATLAB_UNAVAILABLE`) and the UI shows an honest configuration notice plus a CSV batch-export / MATLAB JSON batch-import workflow.

---

## Project Structure

```text
GlucoSakhi/
├── frontend/
│   ├── src/
│   │   ├── accessibility/    # English & Kannada SpeechSynthesis voice helper
│   │   ├── charts/           # BloodSugarTrendChart, TargetRangeDonutChart, WeeklySummaryBarChart, MealContextComparison
│   │   ├── components/       # Layout, Logo, StatusBadge, MatlabStatusBanner, InfoTooltip, ConfirmModal
│   │   ├── i18n/             # English (en) & Kannada (kn) translations
│   │   ├── pages/            # Welcome/Onboarding, Dashboard, Add Reading, My Readings, My Analysis, Reports, Settings
│   │   ├── services/         # localStorage persistence, CSV import/export, PDF report generator, FastAPI client
│   │   ├── styles/           # Lavender / dusty rose / warm ivory theme CSS
│   │   └── types/            # TypeScript interfaces
│   └── package.json
├── backend/
│   ├── api/                  # Pydantic models and FastAPI routes
│   ├── tests/                # Pytest suite for CRUD, CSV, batch import & honest 503 behavior
│   ├── main.py               # FastAPI entrypoint
│   ├── matlab_bridge.py      # MATLAB Engine API + batch CLI bridge
│   └── requirements.txt
├── matlab/
│   ├── descriptive_stats.m
│   ├── moving_average.m
│   ├── linear_trend.m
│   ├── context_summary.m
│   ├── time_in_range.m
│   ├── plot_glucose_timeseries.m
│   ├── run_analysis_pipeline.m
│   └── test_matlab_suite.m
├── data/
│   └── sample_readings.csv   # Clearly labelled synthetic demonstration dataset
└── README.md
```

---

## MATLAB Modules (`matlab/`)

1. **`descriptive_stats.m`**: Computes `mean()`, `median()`, `var(..., 0)` (`N-1` DoF), `std(..., 0)`, `min()`, `max()`, and observation count after filtering `NaN`, non-finite, and non-positive values; supports `7`, `14`, `30`, `90` day windows or all-time.
2. **`moving_average.m`**: Chronologically sorts readings and computes a reading-based centered moving average (default window = `3`) with boundary handling and **no artificial zero padding**.
3. **`linear_trend.m`**: Converts POSIX timestamps to elapsed days `t = (timestamp - initial_timestamp) / 86400`, builds `X = [ones(n, 1), t]`, solves `beta = X \ y`, returns slope (`mg/dL per day`), intercept, predicted values, `R^2`, and classification (`Increasing`, `Decreasing`, `Stable` within configurable `±0.5 mg/dL/day`).
4. **`context_summary.m`**: Groups readings into `Fasting`, `Before Meal`, `After Meal` (combining 1h & 2h post-meal), and `Other`; enforces minimum 3 observations (`insufficient_data` otherwise).
5. **`time_in_range.m`**: Computes count and percentage of recorded SMBG readings within, above, and below patient-configured clinician targets (explicitly distinguished from CGM Time in Range).
6. **`plot_glucose_timeseries.m`**: Generates clean MATLAB figures with `exportgraphics()` / `saveas()`.
7. **`run_analysis_pipeline.m`**: Coordinates validation, sorting, multi-window descriptive stats, moving average, linear regression, context summary, target range distribution, daily averages, optional figure export, and JSON output encoding.
8. **`test_matlab_suite.m`**: Unit tests using `assert()` with numerical tolerances.

---

## Setup & Running Locally

### 1. MATLAB & MATLAB Engine API (Required for Live Analytics)
1. Install **MATLAB R2022b or later**.
2. Install the MATLAB Engine API for Python matching your MATLAB release:
   ```powershell
   cd "<MATLAB_ROOT>\extern\engines\python"
   python -m pip install .
   ```
3. Run the MATLAB unit tests directly in MATLAB:
   ```matlab
   cd('matlab')
   test_matlab_suite
   ```

### 2. Batch Mode (If Live MATLAB Engine Is Not Installed on the Web Server)
1. Export your readings as `glucosakhi_readings.csv` from **My Readings** or **Dashboard**.
2. Run the pipeline in MATLAB on any licensed MATLAB workstation:
   ```matlab
   addpath('matlab');
   cfg = struct('period_days', 30, 'low_target', 70, 'high_target', 180, 'unit', 'mg/dL');
   run_analysis_pipeline('glucosakhi_readings.csv', cfg, 'matlab_result.json', 'trend.png');
   ```
3. Click **Import MATLAB Batch JSON** in GlucoSakhi to load `matlab_result.json` (clearly labelled as an offline batch import).

### 3. FastAPI Backend
```powershell
cd backend
python -m pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 4. React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Testing

```powershell
# Backend API tests
python -m pytest backend/tests/test_api.py -v

# Frontend unit tests & production build
npm --prefix frontend run test
npm --prefix frontend run build
```

---

## Privacy & Medical Disclaimer

- Patient readings and preferences are stored locally in the browser (`localStorage`) with JSON backup/restore, CSV export/import, and corrupt-data recovery.
- No patient data is sent to external analytics services or AI models.
- `data/sample_readings.csv` contains synthetic demonstration records only.
- GlucoSakhi does **not** automatically prescribe target ranges and is for informational tracking only; it does not replace professional medical advice.
