"""Pydantic data models for GlucoSakhi FastAPI backend."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field, field_validator


ReadingContext = Literal[
    "Fasting",
    "Before Meal",
    "1-Hour After Meal",
    "2-Hour After Meal",
    "Other",
]


def parse_datetime_to_posix(date_str: str, time_str: str) -> float:
    """Validate YYYY-MM-DD and HH:MM and convert to UTC POSIX timestamp."""
    dt = datetime.strptime(f"{date_str.strip()} {time_str.strip()}", "%Y-%m-%d %H:%M")
    return dt.replace(tzinfo=timezone.utc).timestamp()


class ReadingBase(BaseModel):
    glucose_mgdl: float = Field(..., gt=0, le=1200, description="Blood glucose reading in mg/dL")
    date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$", description="Date in YYYY-MM-DD format")
    time: str = Field(..., pattern=r"^\d{2}:\d{2}$", description="Time in 24h HH:MM format")
    context: ReadingContext = Field(..., description="Reading meal/timing context")
    notes: str = Field(default="", max_length=500, description="Optional personal notes")

    @field_validator("date", "time")
    @classmethod
    def validate_calendar_datetime(cls, v: str) -> str:
        return v.strip()

    @field_validator("notes")
    @classmethod
    def normalize_notes(cls, v: Optional[str]) -> str:
        return (v or "").strip()

    def to_posix_timestamp(self) -> float:
        return parse_datetime_to_posix(self.date, self.time)


class ReadingCreate(ReadingBase):
    id: Optional[str] = Field(default=None, max_length=64)


class ReadingUpdate(BaseModel):
    glucose_mgdl: Optional[float] = Field(default=None, gt=0, le=1200)
    date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    context: Optional[ReadingContext] = None
    notes: Optional[str] = Field(default=None, max_length=500)


class ReadingRecord(ReadingBase):
    id: str
    timestamp: float
    created_at: str
    updated_at: str


class AnalysisConfig(BaseModel):
    period_days: Union[Literal[7, 14, 30, 90], Literal["all"]] = 30
    low_target: Optional[float] = Field(default=None, gt=0, le=1000)
    high_target: Optional[float] = Field(default=None, gt=0, le=1000)
    moving_average_window: int = Field(default=3, ge=1, le=21)
    stable_threshold: float = Field(default=0.5, ge=0.0, le=50.0)
    unit: Literal["mg/dL", "mmol/L"] = "mg/dL"
    include_plot: bool = False

    @field_validator("high_target")
    @classmethod
    def validate_target_order(cls, high_val: Optional[float], info: Any) -> Optional[float]:
        low_val = info.data.get("low_target")
        if low_val is not None and high_val is not None and low_val >= high_val:
            raise ValueError("high_target must be strictly greater than low_target.")
        return high_val


class AnalyzeRequest(BaseModel):
    readings: Optional[List[ReadingRecord]] = None
    config: AnalysisConfig = Field(default_factory=AnalysisConfig)
    prefer_matlab: bool = False


SUPPORTED_MATLAB_SCHEMA_VERSIONS = {"1.0.0", "1.0"}


class BatchImportRequest(BaseModel):
    """Validates a JSON payload produced externally by matlab/run_analysis_pipeline.m."""
    analysis_result: Dict[str, Any]
    source_filename: Optional[str] = "matlab_result.json"
    expected_period_days: Optional[Union[Literal[7, 14, 30, 90], Literal["all"]]] = None

    @field_validator("analysis_result")
    @classmethod
    def verify_matlab_origin(cls, payload: Dict[str, Any]) -> Dict[str, Any]:
        required_keys = {
            "schema_version",
            "engine",
            "matlab_version",
            "generated_at_utc",
            "period_days",
            "descriptive_stats",
            "moving_average",
            "linear_trend",
            "context_summary",
            "time_in_range",
        }
        missing = required_keys - set(payload.keys())
        if missing:
            raise ValueError(
                f"Incomplete MATLAB batch output JSON. Missing required keys: {sorted(missing)}"
            )
        if str(payload.get("engine", "")).upper() != "MATLAB":
            raise ValueError("Invalid batch JSON: output must originate from MATLAB (engine == 'MATLAB').")
        schema_ver = str(payload.get("schema_version", "")).strip()
        if schema_ver not in SUPPORTED_MATLAB_SCHEMA_VERSIONS:
            raise ValueError(
                f"Unsupported MATLAB JSON schema version '{schema_ver}'. "
                f"Supported versions: {sorted(SUPPORTED_MATLAB_SCHEMA_VERSIONS)}."
            )
        for obj_key in (
            "descriptive_stats",
            "moving_average",
            "linear_trend",
            "context_summary",
            "time_in_range",
        ):
            if not isinstance(payload.get(obj_key), dict):
                raise ValueError(f"Invalid MATLAB batch output JSON: '{obj_key}' must be an object.")
        return payload

    @field_validator("expected_period_days")
    @classmethod
    def check_period_match(
        cls, expected: Optional[Union[Literal[7, 14, 30, 90], Literal["all"]]], info: Any
    ) -> Optional[Union[Literal[7, 14, 30, 90], Literal["all"]]]:
        if expected is None:
            return expected
        payload = info.data.get("analysis_result")
        if isinstance(payload, dict) and "period_days" in payload:
            actual = payload["period_days"]
            if str(actual) != str(expected):
                raise ValueError(
                    f"Mismatched analysis period: MATLAB JSON was generated for '{actual}' days, "
                    f"but '{expected}' days is currently selected."
                )
        return expected
