"""FastAPI REST routes for GlucoSakhi."""

from __future__ import annotations

import csv
import io
import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse, PlainTextResponse

from analysis_adapter import PythonAnalysisAdapter, get_active_engine_adapter
from api.models import (
    AnalysisConfig,
    AnalyzeRequest,
    BatchImportRequest,
    ReadingCreate,
    ReadingRecord,
    ReadingUpdate,
    parse_datetime_to_posix,
)
from matlab_bridge import (
    PROJECT_ROOT,
    MatlabExecutionError,
    MatlabUnavailableError,
    bridge,
)

router = APIRouter(prefix="/api", tags=["GlucoSakhi"])

DEFAULT_STORE_PATH = PROJECT_ROOT / "backend" / "readings_store.json"
SAMPLE_CSV_PATH = PROJECT_ROOT / "data" / "sample_readings.csv"

_store_lock = threading.Lock()
_analysis_cache: Dict[str, Dict[str, Any]] = {}
_latest_analysis_id: Optional[str] = None


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _load_readings_store(store_path: Path = DEFAULT_STORE_PATH) -> List[Dict[str, Any]]:
    if not store_path.exists():
        return []
    try:
        data = json.loads(store_path.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (json.JSONDecodeError, OSError):
        return []


def _save_readings_store(records: List[Dict[str, Any]], store_path: Path = DEFAULT_STORE_PATH) -> None:
    store_path.parent.mkdir(parents=True, exist_ok=True)
    store_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8")


def _register_analysis(result: Dict[str, Any], prefix: str = "an") -> Dict[str, Any]:
    global _latest_analysis_id
    analysis_id = f"{prefix}_{uuid.uuid4().hex[:12]}"
    entry = {
        "analysis_id": analysis_id,
        "engine": result.get("engine", "Python"),
        "execution_mode": result.get("execution_mode", "python_analysis_engine"),
        "engine_label": result.get("engine_label", ""),
        "created_at": _now_iso(),
        "result": result,
    }
    _analysis_cache[analysis_id] = entry
    _latest_analysis_id = analysis_id
    return entry


def _get_or_compute_latest() -> Dict[str, Any]:
    if _latest_analysis_id and _latest_analysis_id in _analysis_cache:
        return _analysis_cache[_latest_analysis_id]
    with _store_lock:
        records = _load_readings_store()
    adapter = PythonAnalysisAdapter()
    result = adapter.analyze(records, AnalysisConfig().model_dump())
    return _register_analysis(result)


@router.get("/health")
def health_check() -> Dict[str, Any]:
    adapter = get_active_engine_adapter(prefer_matlab=False)
    return {
        "status": "ok",
        "service": "GlucoSakhi FastAPI Backend",
        "active_engine": {
            "engine": adapter.engine_name,
            "execution_mode": adapter.execution_mode,
            "engine_label": adapter.engine_label,
        },
        "matlab": bridge.get_status(),
    }


@router.get("/matlab/status")
def get_matlab_status() -> Dict[str, Any]:
    """Return structured MATLAB installation, engine API, session, and error diagnostics."""
    return bridge.get_status()


@router.post("/matlab/connect")
def connect_matlab_engine() -> Any:
    """Attempt to establish or verify a genuine MATLAB Engine session."""
    try:
        status = bridge.connect_engine(force_retry=True)
        return {
            "connected": True,
            "message": "Connected to MATLAB Engine.",
            "status": status,
        }
    except MatlabUnavailableError as exc:
        return JSONResponse(
            status_code=503,
            content={
                "connected": False,
                "code": "MATLAB_UNAVAILABLE",
                "message": str(exc),
                "status": exc.diagnostics,
            },
        )
    except MatlabExecutionError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/matlab/batch")
def run_matlab_batch_endpoint(payload: AnalyzeRequest) -> Any:
    """Execute MATLAB analysis explicitly through `matlab -batch` CLI mode."""
    if payload.readings is not None:
        readings_list = [r.model_dump() for r in payload.readings]
    else:
        with _store_lock:
            readings_list = _load_readings_store()

    try:
        matlab_result = bridge.run_batch_cli(readings_list, payload.config.model_dump())
    except MatlabUnavailableError as exc:
        return JSONResponse(
            status_code=503,
            content={
                "code": "MATLAB_UNAVAILABLE",
                "message": str(exc),
                "execution_mode": "unavailable",
                "diagnostics": exc.diagnostics,
            },
        )
    except MatlabExecutionError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return _register_analysis(matlab_result, prefix="batch_cli")


@router.get("/sample-data")
def get_synthetic_sample_data() -> Dict[str, Any]:
    """Return clearly labelled synthetic sample readings from data/sample_readings.csv."""
    if not SAMPLE_CSV_PATH.exists():
        raise HTTPException(status_code=404, detail="Synthetic sample dataset not found.")

    records: List[Dict[str, Any]] = []
    with SAMPLE_CSV_PATH.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            ts = parse_datetime_to_posix(row["date"], row["time"])
            records.append(
                {
                    "id": row["id"],
                    "date": row["date"],
                    "time": row["time"],
                    "glucose_mgdl": float(row["glucose_mgdl"]),
                    "context": row["context"],
                    "notes": row.get("notes", ""),
                    "timestamp": ts,
                    "created_at": _now_iso(),
                    "updated_at": _now_iso(),
                }
            )

    return {
        "synthetic": True,
        "disclaimer": "Synthetic demonstration readings only; not real patient data.",
        "count": len(records),
        "readings": records,
    }


@router.post("/readings", response_model=ReadingRecord, status_code=201)
def create_reading(payload: ReadingCreate) -> ReadingRecord:
    try:
        ts = payload.to_posix_timestamp()
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid date or time: {exc}") from exc

    now = _now_iso()
    record = ReadingRecord(
        id=payload.id or f"gs_{uuid.uuid4().hex[:10]}",
        glucose_mgdl=payload.glucose_mgdl,
        date=payload.date,
        time=payload.time,
        context=payload.context,
        notes=payload.notes,
        timestamp=ts,
        created_at=now,
        updated_at=now,
    )

    with _store_lock:
        records = _load_readings_store()
        records = [r for r in records if r.get("id") != record.id]
        records.append(record.model_dump())
        records.sort(key=lambda r: r["timestamp"], reverse=True)
        _save_readings_store(records)

    return record


@router.get("/readings")
def list_readings(
    search: Optional[str] = Query(default=None),
    context: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    with _store_lock:
        records = _load_readings_store()

    filtered = records
    if context and context != "All":
        filtered = [r for r in filtered if r.get("context") == context]
    if date_from:
        filtered = [r for r in filtered if r.get("date", "") >= date_from]
    if date_to:
        filtered = [r for r in filtered if r.get("date", "") <= date_to]
    if search:
        q = search.strip().lower()
        filtered = [
            r
            for r in filtered
            if q in str(r.get("notes", "")).lower()
            or q in str(r.get("context", "")).lower()
            or q in str(r.get("date", "")).lower()
            or q in str(r.get("glucose_mgdl", "")).lower()
        ]

    return {"count": len(filtered), "readings": filtered}


@router.put("/readings/{reading_id}", response_model=ReadingRecord)
def update_reading(reading_id: str, payload: ReadingUpdate) -> ReadingRecord:
    with _store_lock:
        records = _load_readings_store()
        idx = next((i for i, r in enumerate(records) if r.get("id") == reading_id), None)
        if idx is None:
            raise HTTPException(status_code=404, detail=f"Reading '{reading_id}' not found.")

        existing = dict(records[idx])
        updates = payload.model_dump(exclude_unset=True)
        existing.update(updates)

        try:
            existing["timestamp"] = parse_datetime_to_posix(existing["date"], existing["time"])
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=f"Invalid date or time: {exc}") from exc

        existing["updated_at"] = _now_iso()
        validated = ReadingRecord(**existing)
        records[idx] = validated.model_dump()
        records.sort(key=lambda r: r["timestamp"], reverse=True)
        _save_readings_store(records)

    return validated


@router.delete("/readings/{reading_id}")
def delete_reading(reading_id: str) -> Dict[str, Any]:
    with _store_lock:
        records = _load_readings_store()
        remaining = [r for r in records if r.get("id") != reading_id]
        if len(remaining) == len(records):
            raise HTTPException(status_code=404, detail=f"Reading '{reading_id}' not found.")
        _save_readings_store(remaining)

    return {"deleted": True, "id": reading_id, "remaining_count": len(remaining)}


@router.post("/analyze")
def analyze_readings(payload: AnalyzeRequest) -> Dict[str, Any]:
    """Run mathematical analysis via the active engine adapter (Python default, or MATLAB if connected)."""
    if payload.readings is not None:
        readings_list = [r.model_dump() for r in payload.readings]
    else:
        with _store_lock:
            readings_list = _load_readings_store()

    cfg_dict = payload.config.model_dump()
    adapter = get_active_engine_adapter(prefer_matlab=payload.prefer_matlab)

    try:
        result = adapter.analyze(readings_list, cfg_dict)
    except MatlabExecutionError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return _register_analysis(result)


@router.get("/analysis/latest")
def get_latest_analysis() -> Dict[str, Any]:
    """Return the most recent analysis (computing automatically from stored readings if needed)."""
    return _get_or_compute_latest()


@router.get("/analysis/summary")
def get_analysis_summary() -> Dict[str, Any]:
    """Return descriptive statistics, time-in-range, and latest reading from latest analysis."""
    entry = _get_or_compute_latest()
    res = entry["result"]
    return {
        "analysis_id": entry["analysis_id"],
        "engine": res.get("engine"),
        "execution_mode": res.get("execution_mode"),
        "engine_label": res.get("engine_label"),
        "period_days": res.get("period_days"),
        "unit": res.get("unit"),
        "latest_reading": res.get("latest_reading"),
        "descriptive_stats": res.get("descriptive_stats"),
        "time_in_range": res.get("time_in_range"),
        "data_validation": res.get("data_validation"),
    }


@router.get("/analysis/trends")
def get_analysis_trends() -> Dict[str, Any]:
    """Return linear regression, moving average, daily averages, and time series from latest analysis."""
    entry = _get_or_compute_latest()
    res = entry["result"]
    return {
        "analysis_id": entry["analysis_id"],
        "engine": res.get("engine"),
        "execution_mode": res.get("execution_mode"),
        "period_days": res.get("period_days"),
        "unit": res.get("unit"),
        "linear_trend": res.get("linear_trend"),
        "moving_average": res.get("moving_average"),
        "daily_summary": res.get("daily_summary"),
        "series": res.get("series"),
    }


@router.get("/analysis/context")
def get_analysis_context() -> Dict[str, Any]:
    """Return meal-context summary from latest analysis."""
    entry = _get_or_compute_latest()
    res = entry["result"]
    return {
        "analysis_id": entry["analysis_id"],
        "engine": res.get("engine"),
        "execution_mode": res.get("execution_mode"),
        "period_days": res.get("period_days"),
        "unit": res.get("unit"),
        "context_summary": res.get("context_summary"),
    }


@router.get("/analysis/{analysis_id}")
def get_analysis_by_id(analysis_id: str) -> Dict[str, Any]:
    if analysis_id not in _analysis_cache:
        raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found.")
    return _analysis_cache[analysis_id]


@router.post("/batch/import-result")
def import_batch_matlab_result(payload: BatchImportRequest) -> Dict[str, Any]:
    """Optional academic import endpoint for external MATLAB-generated JSON files."""
    result = dict(payload.analysis_result)
    result["execution_mode"] = "matlab_batch_import"
    result["imported_source"] = payload.source_filename
    return _register_analysis(result, prefix="batch")


def _records_to_csv(records: List[Dict[str, Any]]) -> str:
    output = io.StringIO()
    fieldnames = ["id", "date", "time", "glucose_mgdl", "context", "notes", "timestamp"]
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    for r in records:
        writer.writerow(
            {
                "id": r.get("id", ""),
                "date": r.get("date", ""),
                "time": r.get("time", ""),
                "glucose_mgdl": r.get("glucose_mgdl", ""),
                "context": r.get("context", "Other"),
                "notes": r.get("notes", ""),
                "timestamp": r.get("timestamp", ""),
            }
        )
    return output.getvalue()


@router.get("/export/csv")
def export_csv_from_store() -> PlainTextResponse:
    with _store_lock:
        records = _load_readings_store()
    csv_text = _records_to_csv(records)
    return PlainTextResponse(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="glucosakhi_readings.csv"'},
    )


@router.post("/export/csv")
def export_csv_from_payload(readings: List[ReadingRecord]) -> PlainTextResponse:
    csv_text = _records_to_csv([r.model_dump() for r in readings])
    return PlainTextResponse(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="glucosakhi_readings.csv"'},
    )


@router.get("/export/report")
def export_report(
    analysis_id: Optional[str] = Query(default=None),
    period_days: str = Query(default="30"),
) -> Dict[str, Any]:
    """Return a structured report sourced from the specified or active analysis engine."""
    if analysis_id:
        if analysis_id not in _analysis_cache:
            raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found.")
        result = _analysis_cache[analysis_id]["result"]
    else:
        with _store_lock:
            records = _load_readings_store()
        parsed_period: Any = "all" if period_days == "all" else int(period_days)
        cfg = AnalysisConfig(period_days=parsed_period).model_dump()
        adapter = get_active_engine_adapter(prefer_matlab=False)
        result = adapter.analyze(records, cfg)

    return {
        "report_title": "GlucoSakhi Blood Glucose Analytical Report",
        "generated_at_utc": _now_iso(),
        "engine": result.get("engine"),
        "execution_mode": result.get("execution_mode"),
        "engine_label": result.get("engine_label"),
        "matlab_version": result.get("matlab_version"),
        "python_version": result.get("python_version"),
        "period_days": result.get("period_days"),
        "unit": result.get("unit"),
        "disclaimer": (
            "This report is for informational personal tracking only and does not "
            "replace professional medical advice, diagnosis, or treatment."
        ),
        "analysis": result,
    }
