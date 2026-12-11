"""GlucoSakhi FastAPI application entrypoint."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from api.routes import router as api_router
from matlab_bridge import PLOTS_DIR

app = FastAPI(
    title="GlucoSakhi API",
    description="MATLAB-powered personal blood glucose tracking and analytical backend.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PLOTS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/api/plots", StaticFiles(directory=str(PLOTS_DIR)), name="plots")
app.include_router(api_router)


@app.get("/")
def root() -> dict:
    return {
        "name": "GlucoSakhi (ग्लाइको सखी)",
        "tagline": "A Little Care, A Better Understanding.",
        "docs": "/docs",
        "health": "/api/health",
    }
