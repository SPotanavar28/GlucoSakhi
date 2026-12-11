"""Python mathematical analysis service implementing GlucoSakhi's MATLAB algorithms.

Every function in this module faithfully mirrors the corresponding MATLAB module
in ../matlab/ (`descriptive_stats.m`, `moving_average.m`, `linear_trend.m`,
`context_summary.m`, `time_in_range.m`, and `run_analysis_pipeline.m`).

Outputs are explicitly tagged with `engine = "Python"` and
`execution_mode = "python_analysis_engine"` so Python-computed results are never
misrepresented as live MATLAB execution.
"""

from __future__ import annotations

import math
import platform
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence, Tuple

import numpy as np

MGDL_PER_MMOLL = 18.0182
SCHEMA_VERSION = "1.0.0"
PYTHON_ENGINE_LABEL = (
    "Python analysis engine – using mathematical methods corresponding to the MATLAB project algorithms."
)


def _is_valid_number(val: Any) -> bool:
    try:
        f = float(val)
        return not math.isnan(f) and math.isfinite(f)
    except (TypeError, ValueError):
        return False


def descriptive_stats(
    values: Sequence[float],
    timestamps: Optional[Sequence[float]] = None,
    window_days: Optional[float] = None,
    reference_time: Optional[float] = None,
) -> Dict[str, Any]:
    """Mirror of matlab/descriptive_stats.m using sample variance (N-1 DoF)."""
    win_label: Any = (
        float(window_days)
        if window_days is not None and _is_valid_number(window_days) and float(window_days) > 0
        else "all"
    )

    if values is None or len(values) == 0:
        return _empty_stats(win_label, "empty", "No glucose readings provided.")

    vals_arr = np.asarray([float(v) if _is_valid_number(v) else math.nan for v in values], dtype=float)
    valid_mask = ~np.isnan(vals_arr) & np.isfinite(vals_arr) & (vals_arr > 0)

    if timestamps is not None and len(timestamps) > 0:
        if len(timestamps) != len(values):
            raise ValueError("values and timestamps must have the same length.")
        ts_arr = np.asarray(
            [float(t) if _is_valid_number(t) else math.nan for t in timestamps], dtype=float
        )
        valid_mask = valid_mask & ~np.isnan(ts_arr) & np.isfinite(ts_arr)
    else:
        ts_arr = None

    clean_values = vals_arr[valid_mask]
    if clean_values.size == 0:
        return _empty_stats(win_label, "empty", "No valid positive finite glucose readings found.")

    if ts_arr is not None and isinstance(win_label, float):
        clean_ts = ts_arr[valid_mask]
        ref_ts = (
            float(reference_time)
            if reference_time is not None and _is_valid_number(reference_time)
            else float(np.max(clean_ts))
        )
        cutoff_ts = ref_ts - (win_label * 86400.0)
        in_window = (clean_ts >= cutoff_ts) & (clean_ts <= ref_ts)
        clean_values = clean_values[in_window]

    n = int(clean_values.size)
    if n == 0:
        return _empty_stats(win_label, "empty", "No readings within the selected time window.")

    mean_val = float(np.mean(clean_values))
    median_val = float(np.median(clean_values))
    min_val = float(np.min(clean_values))
    max_val = float(np.max(clean_values))

    if n >= 2:
        variance_val: Optional[float] = float(np.var(clean_values, ddof=1))
        std_val: Optional[float] = float(np.std(clean_values, ddof=1))
        status_label = "ok"
        note_msg = "Computed using Python sample statistics (N-1 degrees of freedom)."
    else:
        variance_val = None
        std_val = None
        status_label = "single_observation"
        note_msg = "Only 1 observation available; sample variance requires at least 2 observations."

    return {
        "count": n,
        "mean": mean_val,
        "median": median_val,
        "variance": variance_val,
        "std_dev": std_val,
        "min": min_val,
        "max": max_val,
        "window_days": win_label,
        "status": status_label,
        "notes": note_msg,
    }


def _empty_stats(window_label: Any, status_label: str, note_msg: str) -> Dict[str, Any]:
    return {
        "count": 0,
        "mean": None,
        "median": None,
        "variance": None,
        "std_dev": None,
        "min": None,
        "max": None,
        "window_days": window_label,
        "status": status_label,
        "notes": note_msg,
    }


def moving_average(
    values: Sequence[float],
    timestamps: Optional[Sequence[float]] = None,
    window_size: int = 3,
) -> Dict[str, Any]:
    """Mirror of matlab/moving_average.m: centered reading-based filter without zero padding."""
    w = max(1, int(round(window_size)))
    desc = (
        f"Reading-based centered moving average (window = {w} readings; SMBG readings are "
        "irregularly sampled; boundary points averaged without zero padding)."
    )

    if values is None or len(values) == 0:
        return {
            "sorted_values": [],
            "sorted_timestamps": [],
            "smoothed_values": [],
            "window_size": w,
            "count": 0,
            "status": "empty",
            "method_description": desc,
        }

    vals_arr = np.asarray([float(v) if _is_valid_number(v) else math.nan for v in values], dtype=float)
    n_raw = vals_arr.size

    if timestamps is None or len(timestamps) == 0:
        ts_arr = np.arange(1, n_raw + 1, dtype=float)
    else:
        if len(timestamps) != n_raw:
            raise ValueError("values and timestamps must have the same length.")
        ts_arr = np.asarray(
            [float(t) if _is_valid_number(t) else math.nan for t in timestamps], dtype=float
        )

    valid_mask = ~np.isnan(vals_arr) & np.isfinite(vals_arr) & (vals_arr > 0) & ~np.isnan(ts_arr) & np.isfinite(ts_arr)
    clean_vals = vals_arr[valid_mask]
    clean_ts = ts_arr[valid_mask]

    if clean_vals.size == 0:
        return {
            "sorted_values": [],
            "sorted_timestamps": [],
            "smoothed_values": [],
            "window_size": w,
            "count": 0,
            "status": "empty",
            "method_description": desc,
        }

    sort_idx = np.argsort(clean_ts, kind="mergesort")
    sorted_ts = clean_ts[sort_idx]
    sorted_vals = clean_vals[sort_idx]
    n = int(sorted_vals.size)

    half_left = (w - 1) // 2
    half_right = math.ceil((w - 1) / 2)

    smoothed: List[Optional[float]] = []
    for i in range(n):
        left_idx = max(0, i - half_left)
        right_idx = min(n, i + half_right + 1)
        window_slice = sorted_vals[left_idx:right_idx]
        valid_slice = window_slice[~np.isnan(window_slice) & np.isfinite(window_slice)]
        smoothed.append(float(np.mean(valid_slice)) if valid_slice.size > 0 else None)

    return {
        "sorted_values": [float(v) for v in sorted_vals],
        "sorted_timestamps": [float(t) for t in sorted_ts],
        "smoothed_values": smoothed,
        "window_size": w,
        "count": n,
        "status": "small_sample" if n < w else "ok",
        "method_description": desc,
    }


def linear_trend(
    values: Sequence[float],
    timestamps: Sequence[float],
    stable_threshold: float = 0.5,
    slope_unit: str = "mg/dL per day",
) -> Dict[str, Any]:
    """Mirror of matlab/linear_trend.m: OLS linear regression over elapsed days X = [1, t]."""
    thresh = abs(float(stable_threshold)) if _is_valid_number(stable_threshold) else 0.5

    if values is None or timestamps is None or len(values) == 0 or len(timestamps) == 0:
        return _empty_trend(
            thresh,
            slope_unit,
            "insufficient_data",
            "At least 2 timestamped readings are needed to calculate a linear trend.",
            0,
        )

    if len(values) != len(timestamps):
        raise ValueError("values and timestamps must have the same length.")

    vals_arr = np.asarray([float(v) if _is_valid_number(v) else math.nan for v in values], dtype=float)
    ts_arr = np.asarray([float(t) if _is_valid_number(t) else math.nan for t in timestamps], dtype=float)

    valid_mask = (
        ~np.isnan(vals_arr) & np.isfinite(vals_arr) & (vals_arr > 0) & ~np.isnan(ts_arr) & np.isfinite(ts_arr)
    )
    clean_vals = vals_arr[valid_mask]
    clean_ts = ts_arr[valid_mask]

    if clean_vals.size < 2:
        return _empty_trend(
            thresh,
            slope_unit,
            "insufficient_data",
            "At least 2 valid readings are needed to calculate a linear trend.",
            int(clean_vals.size),
        )

    sort_idx = np.argsort(clean_ts, kind="mergesort")
    sorted_ts = clean_ts[sort_idx]
    y = clean_vals[sort_idx]
    n = int(y.size)

    initial_ts = sorted_ts[0]
    t = (sorted_ts - initial_ts) / 86400.0

    if float(np.max(t) - np.min(t)) <= 1e-12:
        res = _empty_trend(
            thresh,
            slope_unit,
            "insufficient_time_span",
            "All readings share the same timestamp; elapsed time span is zero.",
            n,
        )
        res["sorted_timestamps"] = [float(x) for x in sorted_ts]
        res["elapsed_days"] = [float(x) for x in t]
        return res

    X = np.column_stack([np.ones(n, dtype=float), t])
    beta, _, _, _ = np.linalg.lstsq(X, y, rcond=None)
    intercept = float(beta[0])
    slope = float(beta[1])
    predicted = X @ beta

    ss_res = float(np.sum((y - predicted) ** 2))
    ss_tot = float(np.sum((y - np.mean(y)) ** 2))
    if ss_tot <= 1e-12:
        r_squared = 1.0
    else:
        r_squared = max(0.0, 1.0 - (ss_res / ss_tot))

    if slope > thresh:
        classification = "Increasing"
        summary_msg = "Your readings have generally increased during this period."
    elif slope < -thresh:
        classification = "Decreasing"
        summary_msg = "Your readings have generally decreased during this period."
    else:
        classification = "Stable"
        summary_msg = "Your readings have remained fairly steady."

    return {
        "slope": slope,
        "intercept": intercept,
        "predicted_values": [float(v) for v in predicted],
        "elapsed_days": [float(v) for v in t],
        "sorted_timestamps": [float(v) for v in sorted_ts],
        "r_squared": r_squared,
        "classification": classification,
        "stable_threshold": thresh,
        "slope_unit": slope_unit,
        "count": n,
        "status": "ok",
        "summary_message": summary_msg,
        "disclaimer": "Descriptive mathematical trend of recorded readings only; not a medical prediction.",
    }


def _empty_trend(
    stable_threshold: float,
    slope_unit: str,
    status_label: str,
    msg: str,
    count: int,
) -> Dict[str, Any]:
    return {
        "slope": None,
        "intercept": None,
        "predicted_values": [],
        "elapsed_days": [],
        "sorted_timestamps": [],
        "r_squared": None,
        "classification": "Insufficient Data",
        "stable_threshold": stable_threshold,
        "slope_unit": slope_unit,
        "count": count,
        "status": status_label,
        "summary_message": msg,
        "disclaimer": "Descriptive mathematical trend of recorded readings only; not a medical prediction.",
    }


def _normalize_context(raw_ctx: Any) -> str:
    raw_c = str(raw_ctx or "").strip().lower()
    if raw_c == "fasting":
        return "Fasting"
    if raw_c in ("before meal", "before_meal", "pre-meal"):
        return "Before Meal"
    if "after meal" in raw_c or "after_meal" in raw_c or "post-meal" in raw_c:
        return "After Meal"
    return "Other"


def context_summary(
    values: Sequence[float],
    contexts: Sequence[str],
    min_observations: int = 3,
) -> Dict[str, Any]:
    """Mirror of matlab/context_summary.m with minimum 3 observations per group."""
    min_obs = max(1, int(round(min_observations)))
    categories = [
        ("Fasting", "fasting"),
        ("Before Meal", "before_meal"),
        ("After Meal", "after_meal"),
        ("Other", "other"),
    ]

    summary: Dict[str, Any] = {"min_observations": min_obs}
    if values is None or contexts is None or len(values) == 0 or len(contexts) == 0:
        for cat_name, field_key in categories:
            summary[field_key] = _insufficient_context(cat_name, 0, min_obs)
        return summary

    if len(values) != len(contexts):
        raise ValueError("values and contexts must have the same length.")

    normalized = [_normalize_context(c) for c in contexts]

    for cat_name, field_key in categories:
        cat_vals = [
            float(v)
            for v, nc in zip(values, normalized)
            if nc == cat_name and _is_valid_number(v) and float(v) > 0
        ]
        n_cat = len(cat_vals)
        if n_cat < min_obs:
            summary[field_key] = _insufficient_context(cat_name, n_cat, min_obs)
        else:
            st = descriptive_stats(cat_vals)
            st["category"] = cat_name
            st["min_observations"] = min_obs
            st["status"] = "ok"
            summary[field_key] = st

    return summary


def _insufficient_context(cat_name: str, count_val: int, min_obs: int) -> Dict[str, Any]:
    return {
        "category": cat_name,
        "count": count_val,
        "min_observations": min_obs,
        "mean": None,
        "median": None,
        "variance": None,
        "std_dev": None,
        "min": None,
        "max": None,
        "status": "insufficient_data",
        "notes": f"Insufficient data: {count_val} reading(s) recorded; at least {min_obs} required.",
    }


def time_in_range(
    values: Sequence[float],
    low_target: Optional[float],
    high_target: Optional[float],
) -> Dict[str, Any]:
    """Mirror of matlab/time_in_range.m for recorded SMBG readings."""
    label_text = (
        "Percentage of recorded readings within configured target "
        "(not continuous glucose monitoring Time in Range)."
    )

    if (
        low_target is None
        or high_target is None
        or not _is_valid_number(low_target)
        or not _is_valid_number(high_target)
        or float(low_target) >= float(high_target)
    ):
        return {
            "within_count": 0,
            "above_count": 0,
            "below_count": 0,
            "within_pct": None,
            "above_pct": None,
            "below_pct": None,
            "total_observations": 0,
            "low_target": None,
            "high_target": None,
            "status": "target_not_configured",
            "label": label_text,
        }

    low_f = float(low_target)
    high_f = float(high_target)

    clean_vals = [float(v) for v in (values or []) if _is_valid_number(v) and float(v) > 0]
    total = len(clean_vals)
    if total == 0:
        return {
            "within_count": 0,
            "above_count": 0,
            "below_count": 0,
            "within_pct": None,
            "above_pct": None,
            "below_pct": None,
            "total_observations": 0,
            "low_target": low_f,
            "high_target": high_f,
            "status": "empty",
            "label": label_text,
        }

    below_count = sum(1 for v in clean_vals if v < low_f)
    above_count = sum(1 for v in clean_vals if v > high_f)
    within_count = sum(1 for v in clean_vals if low_f <= v <= high_f)

    return {
        "within_count": within_count,
        "above_count": above_count,
        "below_count": below_count,
        "within_pct": (within_count / total) * 100.0,
        "above_pct": (above_count / total) * 100.0,
        "below_pct": (below_count / total) * 100.0,
        "total_observations": total,
        "low_target": low_f,
        "high_target": high_f,
        "status": "ok",
        "label": label_text,
    }


def compute_daily_summary(
    dates: Sequence[str],
    values: Sequence[float],
    max_days: int = 7,
) -> List[Dict[str, Any]]:
    """Compute daily average glucose from actual chronologically sorted readings."""
    if not dates or not values:
        return []

    grouped: Dict[str, List[float]] = {}
    for d, v in zip(dates, values):
        grouped.setdefault(d, []).append(float(v))

    unique_dates = list(grouped.keys())
    selected_dates = unique_dates[-max_days:]

    daily: List[Dict[str, Any]] = []
    for d_str in selected_dates:
        day_vals = grouped[d_str]
        try:
            dt = datetime.strptime(d_str, "%Y-%m-%d")
            day_label = dt.strftime("%a %d")
        except ValueError:
            day_label = d_str
        daily.append(
            {
                "date": d_str,
                "day_label": day_label,
                "average": float(np.mean(day_vals)),
                "count": len(day_vals),
            }
        )
    return daily


def _parse_record_timestamp(rec: Dict[str, Any]) -> Tuple[Optional[float], str, str]:
    d_str = str(rec.get("date") or "").strip()
    t_str = str(rec.get("time") or "00:00").strip()
    raw_ts = rec.get("timestamp")

    if _is_valid_number(raw_ts):
        ts_val = float(raw_ts)
        if not d_str:
            dt = datetime.fromtimestamp(ts_val, tz=timezone.utc)
            d_str = dt.strftime("%Y-%m-%d")
            t_str = dt.strftime("%H:%M")
        return ts_val, d_str, t_str

    if d_str:
        for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d"):
            try:
                candidate = f"{d_str} {t_str}" if "%H" in fmt else d_str
                dt = datetime.strptime(candidate, fmt).replace(tzinfo=timezone.utc)
                return dt.timestamp(), d_str, t_str
            except ValueError:
                continue

    return None, d_str, t_str


def run_python_analysis_pipeline(
    readings: Sequence[Dict[str, Any]],
    config: Dict[str, Any],
) -> Dict[str, Any]:
    """Coordinate all Python mathematical modules matching matlab/run_analysis_pipeline.m."""
    raw_period = config.get("period_days", 30)
    if str(raw_period).lower() == "all":
        period_days: Any = "all"
        period_num: Optional[float] = None
    else:
        period_num = float(raw_period)
        period_days = int(period_num) if period_num.is_integer() else period_num

    ma_window = int(config.get("moving_average_window", 3) or 3)
    stable_threshold = float(config.get("stable_threshold", 0.5) or 0.5)
    low_target_raw = config.get("low_target")
    high_target_raw = config.get("high_target")
    unit_raw = str(config.get("unit", "mg/dL")).strip()
    unit_label = "mmol/L" if unit_raw.lower() == "mmol/l" else "mg/dL"

    low_target: Optional[float] = float(low_target_raw) if _is_valid_number(low_target_raw) else None
    high_target: Optional[float] = float(high_target_raw) if _is_valid_number(high_target_raw) else None

    valid_records: List[Dict[str, Any]] = []
    raw_count = len(readings or [])

    for idx, rec in enumerate(readings or []):
        raw_val = rec.get("glucose_mgdl", rec.get("glucose", rec.get("value")))
        if not _is_valid_number(raw_val) or float(raw_val) <= 0:
            continue
        ts_val, d_str, t_str = _parse_record_timestamp(rec)
        if ts_val is None or not _is_valid_number(ts_val):
            continue
        valid_records.append(
            {
                "id": str(rec.get("id") or f"r_{idx + 1}"),
                "value_mgdl": float(raw_val),
                "timestamp": float(ts_val),
                "date": d_str,
                "time": t_str,
                "context": str(rec.get("context") or rec.get("reading_context") or "Other"),
            }
        )

    # Chronological sort (stable)
    valid_records.sort(key=lambda r: r["timestamp"])

    if unit_label == "mmol/L":
        for r in valid_records:
            r["value"] = r["value_mgdl"] / MGDL_PER_MMOLL
        if low_target is not None:
            low_target = low_target / MGDL_PER_MMOLL
        if high_target is not None:
            high_target = high_target / MGDL_PER_MMOLL
        stable_threshold = stable_threshold / MGDL_PER_MMOLL
        slope_unit = "mmol/L per day"
    else:
        for r in valid_records:
            r["value"] = r["value_mgdl"]
        slope_unit = "mg/dL per day"

    all_vals = [r["value"] for r in valid_records]
    all_ts = [r["timestamp"] for r in valid_records]
    ref_ts = max(all_ts) if all_ts else None

    multi_windows = {
        "days_7": descriptive_stats(all_vals, all_ts, 7, ref_ts),
        "days_14": descriptive_stats(all_vals, all_ts, 14, ref_ts),
        "days_30": descriptive_stats(all_vals, all_ts, 30, ref_ts),
        "days_90": descriptive_stats(all_vals, all_ts, 90, ref_ts),
        "all_time": descriptive_stats(all_vals, all_ts, None, ref_ts),
    }

    if valid_records and period_num is not None and period_num > 0 and ref_ts is not None:
        cutoff_ts = ref_ts - (period_num * 86400.0)
        window_records = [r for r in valid_records if cutoff_ts <= r["timestamp"] <= ref_ts]
    else:
        window_records = list(valid_records)

    vals = [r["value"] for r in window_records]
    ts = [r["timestamp"] for r in window_records]
    ctx = [r["context"] for r in window_records]
    dates = [r["date"] for r in window_records]

    stats = descriptive_stats(vals, ts, None)
    ma = moving_average(vals, ts, ma_window)
    trend = linear_trend(vals, ts, stable_threshold, slope_unit=slope_unit)
    ctx_stats = context_summary(vals, ctx, 3)
    tir = time_in_range(vals, low_target, high_target)
    daily_summary = compute_daily_summary(dates, vals, max_days=7)

    if valid_records:
        last = valid_records[-1]
        if low_target is not None and high_target is not None and low_target < high_target:
            if last["value"] < low_target:
                t_status = "below"
            elif last["value"] > high_target:
                t_status = "above"
            else:
                t_status = "within"
        else:
            t_status = "unconfigured"
        latest = {
            "id": last["id"],
            "value": last["value"],
            "timestamp": last["timestamp"],
            "date": last["date"],
            "time": last["time"],
            "context": last["context"],
            "target_status": t_status,
        }
    else:
        latest = {
            "id": "",
            "value": None,
            "timestamp": None,
            "date": "",
            "time": "",
            "context": "",
            "target_status": "empty",
        }

    series_points: List[Dict[str, Any]] = []
    predicted = trend.get("predicted_values") or []
    smoothed = ma.get("smoothed_values") or []
    for i, rec in enumerate(window_records):
        series_points.append(
            {
                "id": rec["id"],
                "timestamp": rec["timestamp"],
                "date": rec["date"],
                "time": rec["time"],
                "value": rec["value"],
                "moving_average": smoothed[i] if i < len(smoothed) else None,
                "trend_predicted": predicted[i] if trend["status"] == "ok" and i < len(predicted) else None,
                "context": rec["context"],
            }
        )

    invalid_count = max(0, raw_count - len(valid_records))
    val_warnings: List[str] = []
    if invalid_count > 0:
        val_warnings.append(
            f"{invalid_count} invalid record(s) with missing glucose or malformed date/time were excluded."
        )
    if len(window_records) == 0:
        val_warnings.append("No valid readings found inside the selected analysis period.")
        val_status = "empty"
    elif len(window_records) < 2:
        val_warnings.append(
            "Only 1 reading in period; variance, standard deviation, and linear trend require at least 2 readings."
        )
        val_status = "insufficient_for_trend"
    else:
        val_status = "ok"

    if low_target is None or high_target is None or low_target >= high_target:
        val_warnings.append(
            "Clinician target range not configured; Time-in-Range percentages omitted."
        )

    return {
        "schema_version": SCHEMA_VERSION,
        "engine": "Python",
        "engine_label": PYTHON_ENGINE_LABEL,
        "python_version": platform.python_version(),
        "matlab_version": None,
        "execution_mode": "python_analysis_engine",
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "unit": unit_label,
        "period_days": period_days,
        "total_valid_records": len(valid_records),
        "window_record_count": len(window_records),
        "data_validation": {
            "raw_record_count": raw_count,
            "valid_record_count": len(valid_records),
            "invalid_record_count": invalid_count,
            "window_record_count": len(window_records),
            "date_range_start": window_records[0]["date"] if window_records else "",
            "date_range_end": window_records[-1]["date"] if window_records else "",
            "status": val_status,
            "warnings": val_warnings,
        },
        "latest_reading": latest,
        "descriptive_stats": stats,
        "multi_window_stats": multi_windows,
        "moving_average": {
            "window_size": ma["window_size"],
            "count": ma["count"],
            "status": ma["status"],
            "method_description": ma["method_description"],
        },
        "linear_trend": trend,
        "context_summary": ctx_stats,
        "time_in_range": tir,
        "daily_summary": daily_summary,
        "series": series_points,
    }
