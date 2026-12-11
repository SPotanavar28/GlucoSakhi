"""Mathematical unit tests for GlucoSakhi Python analysis service.

Uses the exact same test inputs and numerical tolerances (1e-6) as
matlab/test_matlab_suite.m to verify parity between the Python and MATLAB
implementations.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from analysis_service import (  # noqa: E402
    PYTHON_ENGINE_LABEL,
    compute_daily_summary,
    context_summary,
    descriptive_stats,
    linear_trend,
    moving_average,
    run_python_analysis_pipeline,
    time_in_range,
)

TOL = 1e-6


def test_1_descriptive_stats_matches_matlab_suite() -> None:
    vals = [100, 120, 140, 160, 180]
    st = descriptive_stats(vals)
    assert st["count"] == 5
    assert abs(st["mean"] - 140.0) < TOL
    assert abs(st["median"] - 140.0) < TOL
    assert abs(st["variance"] - 1000.0) < TOL
    assert abs(st["std_dev"] - math.sqrt(1000.0)) < TOL
    assert abs(st["min"] - 100.0) < TOL
    assert abs(st["max"] - 180.0) < TOL
    assert st["status"] == "ok"


def test_2_empty_dataset_handling() -> None:
    st_empty = descriptive_stats([])
    assert st_empty["count"] == 0
    assert st_empty["mean"] is None
    assert st_empty["status"] == "empty"


def test_3_single_reading_handling() -> None:
    st_single = descriptive_stats([115])
    assert st_single["count"] == 1
    assert abs(st_single["mean"] - 115.0) < TOL
    assert st_single["variance"] is None
    assert st_single["std_dev"] is None
    assert st_single["status"] == "single_observation"


def test_4_missing_and_invalid_value_filtering() -> None:
    st_dirty = descriptive_stats([110, math.nan, 130, math.inf, -20, 0, 150])
    assert st_dirty["count"] == 3
    assert abs(st_dirty["mean"] - 130.0) < TOL


def test_5_time_window_filtering_7_30_90_days() -> None:
    day_sec = 86400
    base_ts = 1700000000
    ts_win = [base_ts + d * day_sec for d in (0, 20, 60, 88, 92)]
    vals_win = [200, 160, 140, 110, 120]

    st_7 = descriptive_stats(vals_win, ts_win, 7, base_ts + 92 * day_sec)
    assert st_7["count"] == 2
    assert abs(st_7["mean"] - 115.0) < TOL

    st_30 = descriptive_stats(vals_win, ts_win, 30, base_ts + 92 * day_sec)
    assert st_30["count"] == 2

    st_90 = descriptive_stats(vals_win, ts_win, 90, base_ts + 92 * day_sec)
    assert st_90["count"] == 4


def test_6_centered_moving_average_boundaries_and_sorting() -> None:
    ma_res = moving_average([150, 90, 120, 180], [300, 100, 200, 400], 3)
    expected_ma = [105.0, 120.0, 150.0, 165.0]
    assert len(ma_res["smoothed_values"]) == 4
    for actual, exp in zip(ma_res["smoothed_values"], expected_ma):
        assert abs(actual - exp) < TOL
    assert ma_res["status"] == "ok"


def test_7_linear_trend_increasing_decreasing_stable() -> None:
    day_sec = 86400
    base_ts = 1700000000
    ts_trend = [base_ts + d * day_sec for d in range(5)]

    tr_inc = linear_trend([100, 105, 110, 115, 120], ts_trend, 0.5)
    assert abs(tr_inc["slope"] - 5.0) < TOL
    assert abs(tr_inc["r_squared"] - 1.0) < TOL
    assert tr_inc["classification"] == "Increasing"

    tr_dec = linear_trend([140, 136, 132, 128, 124], ts_trend, 0.5)
    assert abs(tr_dec["slope"] + 4.0) < TOL
    assert tr_dec["classification"] == "Decreasing"

    tr_stb = linear_trend([120, 120.25, 120.5, 120.75, 121.0], ts_trend, 0.5)
    assert abs(tr_stb["slope"] - 0.25) < TOL
    assert tr_stb["classification"] == "Stable"


def test_8_context_separation_and_insufficient_data() -> None:
    ctx_vals = [95, 100, 105, 118, 122, 145, 155, 165, 130]
    ctx_labels = [
        "Fasting",
        "Fasting",
        "Fasting",
        "Before Meal",
        "Before Meal",
        "1-Hour After Meal",
        "2-Hour After Meal",
        "After Meal",
        "Other",
    ]
    cs = context_summary(ctx_vals, ctx_labels, 3)
    assert cs["fasting"]["status"] == "ok" and cs["fasting"]["count"] == 3
    assert abs(cs["fasting"]["mean"] - 100.0) < TOL
    assert cs["before_meal"]["status"] == "insufficient_data" and cs["before_meal"]["count"] == 2
    assert cs["after_meal"]["status"] == "ok" and cs["after_meal"]["count"] == 3
    assert abs(cs["after_meal"]["mean"] - 155.0) < TOL
    assert cs["other"]["status"] == "insufficient_data" and cs["other"]["count"] == 1


def test_9_time_in_range_counts_and_percentages() -> None:
    tir = time_in_range([65, 80, 120, 175, 210], 70, 180)
    assert tir["total_observations"] == 5
    assert tir["below_count"] == 1 and abs(tir["below_pct"] - 20.0) < TOL
    assert tir["within_count"] == 3 and abs(tir["within_pct"] - 60.0) < TOL
    assert tir["above_count"] == 1 and abs(tir["above_pct"] - 20.0) < TOL
    assert tir["status"] == "ok"

    tir_unconf = time_in_range([100, 120], None, None)
    assert tir_unconf["status"] == "target_not_configured"


def test_10_small_dataset_two_readings_and_identical_timestamps() -> None:
    base_ts = 1700000000
    day_sec = 86400

    st_two = descriptive_stats([110, 130])
    assert st_two["count"] == 2 and abs(st_two["mean"] - 120.0) < TOL and st_two["status"] == "ok"

    ma_two = moving_average([110, 130], [base_ts, base_ts + day_sec], 3)
    assert ma_two["status"] == "small_sample" and len(ma_two["smoothed_values"]) == 2
    assert abs(ma_two["smoothed_values"][0] - 120.0) < TOL
    assert abs(ma_two["smoothed_values"][1] - 120.0) < TOL

    tr_same_ts = linear_trend([110, 130], [base_ts, base_ts], 0.5)
    assert tr_same_ts["status"] == "insufficient_time_span" and tr_same_ts["slope"] is None

    cs_two = context_summary([110, 130], ["Fasting", "Fasting"], 3)
    assert cs_two["fasting"]["status"] == "insufficient_data" and cs_two["fasting"]["count"] == 2


def test_full_python_pipeline_irregular_intervals_and_daily_summary() -> None:
    records = [
        {"id": "a3", "glucose_mgdl": 150, "date": "2026-12-10", "time": "14:00", "context": "2-Hour After Meal"},
        {"id": "a1", "glucose_mgdl": 100, "date": "2026-12-08", "time": "07:00", "context": "Fasting"},
        {"id": "a2", "glucose_mgdl": 120, "date": "2026-12-08", "time": "19:00", "context": "Before Meal"},
    ]
    out = run_python_analysis_pipeline(
        records,
        {"period_days": 30, "low_target": 70, "high_target": 180, "unit": "mg/dL"},
    )
    assert out["engine"] == "Python"
    assert out["execution_mode"] == "python_analysis_engine"
    assert out["engine_label"] == PYTHON_ENGINE_LABEL
    assert out["window_record_count"] == 3
    assert [p["id"] for p in out["series"]] == ["a1", "a2", "a3"]
    assert len(out["daily_summary"]) == 2
    assert abs(out["daily_summary"][0]["average"] - 110.0) < TOL
    assert abs(out["daily_summary"][1]["average"] - 150.0) < TOL
