"""Tests for GlucoSakhi FastAPI backend and MATLAB bridge."""

from __future__ import annotations

import json
import sys
import types
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import api.routes as routes  # noqa: E402
from main import app  # noqa: E402
from matlab_bridge import (  # noqa: E402
    MATLAB_DIR,
    MatlabBridge,
    MatlabExecutionError,
    MatlabUnavailableError,
)


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    temp_store = tmp_path / "test_readings.json"
    monkeypatch.setattr(routes, "DEFAULT_STORE_PATH", temp_store)
    routes._analysis_cache.clear()
    routes._latest_analysis_id = None
    return TestClient(app)


def _sample_two_readings_payload() -> list[dict]:
    return [
        {
            "id": "r1",
            "glucose_mgdl": 110.0,
            "date": "2026-12-09",
            "time": "08:00",
            "context": "Fasting",
            "notes": "Reading 1",
            "timestamp": 1796803200.0,
            "created_at": "2026-12-09T08:00:00Z",
            "updated_at": "2026-12-09T08:00:00Z",
        },
        {
            "id": "r2",
            "glucose_mgdl": 130.0,
            "date": "2026-12-10",
            "time": "08:00",
            "context": "Fasting",
            "notes": "Reading 2",
            "timestamp": 1796889600.0,
            "created_at": "2026-12-10T08:00:00Z",
            "updated_at": "2026-12-10T08:00:00Z",
        },
    ]


def test_health_and_matlab_status_endpoints(client: TestClient) -> None:
    health_resp = client.get("/api/health")
    assert health_resp.status_code == 200
    assert health_resp.json()["status"] == "ok"

    status_resp = client.get("/api/matlab/status")
    assert status_resp.status_code == 200
    status_data = status_resp.json()
    for key in (
        "matlab_installed",
        "matlab_install_path",
        "matlab_executable_path",
        "matlab_engine_installed",
        "engine_connected",
        "matlab_online_available",
        "matlab_online_connected_to_backend",
        "matlab_online_url",
        "execution_method",
        "matlab_version",
        "last_connection_error",
        "batch_command_template",
    ):
        assert key in status_data
    assert status_data["matlab_online_url"] == "https://matlab.mathworks.com/"
    assert status_data["matlab_online_connected_to_backend"] is False
    assert str(MATLAB_DIR.resolve()) in status_data["batch_command_template"]


def test_automatic_python_analysis_and_sub_endpoints(client: TestClient) -> None:
    readings = _sample_two_readings_payload()
    an = client.post(
        "/api/analyze",
        json={"readings": readings, "config": {"period_days": 30, "low_target": 70, "high_target": 180}},
    )
    assert an.status_code == 200
    body = an.json()
    assert body["engine"] == "Python"
    assert body["execution_mode"] == "python_analysis_engine"
    assert "Python analysis engine" in body["engine_label"]
    aid = body["analysis_id"]
    assert body["result"]["descriptive_stats"]["count"] == 2
    assert body["result"]["descriptive_stats"]["mean"] == 120.0
    assert body["result"]["context_summary"]["fasting"]["status"] == "insufficient_data"

    # Dedicated retrieval endpoints
    latest = client.get("/api/analysis/latest")
    assert latest.status_code == 200
    assert latest.json()["analysis_id"] == aid

    by_id = client.get(f"/api/analysis/{aid}")
    assert by_id.status_code == 200
    assert by_id.json()["result"]["engine"] == "Python"

    summary = client.get("/api/analysis/summary")
    assert summary.status_code == 200
    assert summary.json()["descriptive_stats"]["mean"] == 120.0
    assert summary.json()["time_in_range"]["within_pct"] == 100.0

    trends = client.get("/api/analysis/trends")
    assert trends.status_code == 200
    assert trends.json()["linear_trend"]["classification"] == "Increasing"

    context = client.get("/api/analysis/context")
    assert context.status_code == 200
    assert context.json()["context_summary"]["fasting"]["status"] == "insufficient_data"

    report = client.get("/api/export/report", params={"analysis_id": aid})
    assert report.status_code == 200
    assert report.json()["engine"] == "Python"
    assert "does not replace professional medical advice" in report.json()["disclaimer"]


# Scenario 1, 2, 3: MATLAB Desktop not installed / connect returns 503 honestly
def test_matlab_not_installed_and_connect_returns_503(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    isolated_bridge = MatlabBridge(matlab_dir=MATLAB_DIR)
    monkeypatch.setattr(isolated_bridge, "_detect_matlab_engine_pkg", lambda: False)
    monkeypatch.setattr(isolated_bridge, "_detect_matlab_installation", lambda: (None, None, None))
    monkeypatch.setattr(
        isolated_bridge,
        "_import_matlab_engine",
        lambda: (_ for _ in ()).throw(ImportError("No module named 'matlabengine'")),
    )
    monkeypatch.setattr(routes, "bridge", isolated_bridge)

    st = client.get("/api/matlab/status").json()
    assert st["matlab_installed"] is False
    assert st["matlab_executable_path"] is None
    assert st["matlab_engine_installed"] is False
    assert st["engine_connected"] is False
    assert st["last_connection_error"] is not None

    conn = client.post("/api/matlab/connect")
    assert conn.status_code == 503
    conn_data = conn.json()
    assert conn_data["connected"] is False
    assert conn_data["code"] == "MATLAB_UNAVAILABLE"

    # Automatic /api/analyze still succeeds via PythonAnalysisAdapter when MATLAB is unavailable
    an = client.post("/api/analyze", json={"readings": _sample_two_readings_payload(), "config": {"period_days": 30}})
    assert an.status_code == 200
    assert an.json()["engine"] == "Python"
    assert an.json()["execution_mode"] == "python_analysis_engine"


# Scenario 4 & 5 & 10 (unit test with controlled fake engine module): Engine startup, execution & 2-reading dataset
def test_bridge_engine_startup_and_two_reading_execution_unit(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: dict = {"added_paths": [], "ran_args": None}

    class FakeEngine:
        def addpath(self, p: str, nargout: int = 0) -> None:
            calls["added_paths"].append(p)

        def which(self, fn_name: str, nargout: int = 1) -> str:
            return str(MATLAB_DIR / f"{fn_name}.m")

        def version(self, nargout: int = 1) -> str:
            return "9.14.0.2206163 (R2023a)"

        def run_analysis_pipeline(
            self, input_json: str, cfg_json: str, output_json: str, plot_arg: str, nargout: int = 1
        ) -> dict:
            calls["ran_args"] = (input_json, cfg_json, output_json, plot_arg)
            assert Path(input_json).is_absolute()
            assert Path(cfg_json).is_absolute()
            assert Path(output_json).is_absolute()
            in_data = json.loads(Path(input_json).read_text(encoding="utf-8"))
            assert len(in_data["readings"]) == 2
            out_payload = {
                "engine": "MATLAB",
                "matlab_version": "9.14.0.2206163 (R2023a)",
                "execution_mode": "live_matlab_engine",
                "unit": "mg/dL",
                "period_days": 30,
                "total_valid_records": 2,
                "window_record_count": 2,
                "descriptive_stats": {
                    "count": 2,
                    "mean": 120.0,
                    "median": 120.0,
                    "variance": 200.0,
                    "std_dev": 14.1421356,
                    "min": 110.0,
                    "max": 130.0,
                    "status": "ok",
                },
                "moving_average": {"window_size": 3, "count": 2, "status": "small_sample", "method_description": "test"},
                "linear_trend": {
                    "slope": 20.0,
                    "intercept": 110.0,
                    "predicted_values": [110.0, 130.0],
                    "elapsed_days": [0.0, 1.0],
                    "sorted_timestamps": [1796803200.0, 1796889600.0],
                    "r_squared": 1.0,
                    "classification": "Increasing",
                    "stable_threshold": 0.5,
                    "slope_unit": "mg/dL per day",
                    "count": 2,
                    "status": "ok",
                    "summary_message": "Your readings have generally increased during this period.",
                    "disclaimer": "Descriptive trend only.",
                },
                "context_summary": {
                    "min_observations": 3,
                    "fasting": {"category": "Fasting", "count": 2, "mean": None, "status": "insufficient_data"},
                    "before_meal": {"category": "Before Meal", "count": 0, "mean": None, "status": "insufficient_data"},
                    "after_meal": {"category": "After Meal", "count": 0, "mean": None, "status": "insufficient_data"},
                    "other": {"category": "Other", "count": 0, "mean": None, "status": "insufficient_data"},
                },
                "time_in_range": {
                    "within_count": 2,
                    "above_count": 0,
                    "below_count": 0,
                    "within_pct": 100.0,
                    "above_pct": 0.0,
                    "below_pct": 0.0,
                    "total_observations": 2,
                    "low_target": 70.0,
                    "high_target": 180.0,
                    "status": "ok",
                    "label": "SMBG percentage",
                },
                "daily_summary": [
                    {"date": "2026-12-09", "day_label": "Wed 09", "average": 110.0, "count": 1},
                    {"date": "2026-12-10", "day_label": "Thu 10", "average": 130.0, "count": 1},
                ],
                "series": [
                    {"id": "r1", "timestamp": 1796803200.0, "date": "2026-12-09", "time": "08:00", "value": 110.0, "moving_average": 120.0, "trend_predicted": 110.0, "context": "Fasting"},
                    {"id": "r2", "timestamp": 1796889600.0, "date": "2026-12-10", "time": "08:00", "value": 130.0, "moving_average": 120.0, "trend_predicted": 130.0, "context": "Fasting"},
                ],
            }
            Path(output_json).write_text(json.dumps(out_payload), encoding="utf-8")
            return out_payload

        def quit(self) -> None:
            pass

    fake_mod = types.SimpleNamespace(start_matlab=lambda: FakeEngine())
    test_bridge = MatlabBridge(matlab_dir=MATLAB_DIR)
    monkeypatch.setattr(test_bridge, "_import_matlab_engine", lambda: fake_mod)
    monkeypatch.setattr(test_bridge, "_detect_matlab_engine_pkg", lambda: True)
    monkeypatch.setattr(
        test_bridge,
        "_detect_matlab_installation",
        lambda: ("C:/MATLAB/R2024b/bin/matlab.exe", "C:/MATLAB/R2024b", "R2024b"),
    )
    monkeypatch.setattr(routes, "bridge", test_bridge)
    monkeypatch.setattr(
        routes,
        "get_active_engine_adapter",
        lambda prefer_matlab=False: __import__("analysis_adapter").get_active_engine_adapter(
            prefer_matlab=prefer_matlab, matlab_bridge=test_bridge
        ),
    )

    conn = client.post("/api/matlab/connect")
    assert conn.status_code == 200
    assert conn.json()["connected"] is True
    assert str(MATLAB_DIR.resolve()) in calls["added_paths"]

    an = client.post(
        "/api/analyze",
        json={
            "readings": _sample_two_readings_payload(),
            "config": {"period_days": 30, "low_target": 70, "high_target": 180},
            "prefer_matlab": True,
        },
    )
    assert an.status_code == 200
    data = an.json()
    assert data["execution_mode"] == "live_matlab_engine"
    assert data["result"]["descriptive_stats"]["count"] == 2
    assert data["result"]["context_summary"]["fasting"]["status"] == "insufficient_data"
    assert data["result"]["context_summary"]["fasting"]["mean"] is None
    assert data["result"]["time_in_range"]["above_pct"] == 0.0


# Scenario 6 & 7: Batch CLI execution success and execution failure
def test_batch_cli_execution_and_failure_handling(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    fake_exe = tmp_path / "matlab.exe"
    fake_exe.write_text("stub", encoding="utf-8")

    test_bridge = MatlabBridge(matlab_dir=MATLAB_DIR)
    monkeypatch.setattr(test_bridge, "_detect_matlab_engine_pkg", lambda: False)
    monkeypatch.setattr(
        test_bridge,
        "_detect_matlab_installation",
        lambda: (str(fake_exe), str(tmp_path), "R2024b"),
    )
    monkeypatch.setattr(routes, "bridge", test_bridge)
    monkeypatch.setattr(
        routes,
        "get_active_engine_adapter",
        lambda prefer_matlab=False: __import__("analysis_adapter").get_active_engine_adapter(
            prefer_matlab=prefer_matlab, matlab_bridge=test_bridge
        ),
    )

    # 7. Successful batch execution via subprocess contract
    def fake_subprocess_ok(cmd, capture_output, text, timeout, check):
        assert Path(cmd[0]) == fake_exe.resolve()
        assert cmd[1] == "-batch"
        expr = cmd[2]
        # Extract output JSON path (3rd quoted arg in run_analysis_pipeline)
        parts = expr.split("'")
        out_path = Path(parts[7])
        out_path.write_text(
            json.dumps(
                {
                    "engine": "MATLAB",
                    "matlab_version": "R2024b",
                    "execution_mode": "matlab_batch_cli",
                    "descriptive_stats": {"count": 2, "mean": 120.0, "status": "ok"},
                    "moving_average": {"window_size": 3, "count": 2, "status": "small_sample"},
                    "linear_trend": {"classification": "Stable", "slope": 0.0, "status": "ok"},
                    "context_summary": {"fasting": {"status": "insufficient_data", "count": 2}},
                    "time_in_range": {"within_pct": 100.0, "status": "ok"},
                }
            ),
            encoding="utf-8",
        )
        return types.SimpleNamespace(returncode=0, stdout="Batch OK", stderr="")

    monkeypatch.setattr("matlab_bridge.subprocess.run", fake_subprocess_ok)
    ok_resp = client.post("/api/matlab/batch", json={"readings": _sample_two_readings_payload()})
    assert ok_resp.status_code == 200
    assert ok_resp.json()["execution_mode"] == "matlab_batch_cli"
    assert ok_resp.json()["result"]["batch_diagnostics"]["stdout"] == "Batch OK"

    # 6. Execution failure (non-zero returncode)
    def fake_subprocess_fail(cmd, capture_output, text, timeout, check):
        return types.SimpleNamespace(returncode=1, stdout="", stderr="Undefined function or variable.")

    monkeypatch.setattr("matlab_bridge.subprocess.run", fake_subprocess_fail)
    fail_resp = client.post("/api/matlab/batch", json={"readings": _sample_two_readings_payload()})
    assert fail_resp.status_code == 500
    assert "exited with code 1" in fail_resp.json()["detail"]


# Scenario 8: Invalid batch JSON import, unsupported schema, and mismatched period rejected
def test_invalid_batch_json_import_rejected(client: TestClient) -> None:
    valid_base = {
        "schema_version": "1.0.0",
        "engine": "MATLAB",
        "matlab_version": "24.2.0 (R2024b)",
        "generated_at_utc": "2026-12-10T10:00:00Z",
        "period_days": 30,
        "descriptive_stats": {"count": 2, "mean": 120.0, "status": "ok"},
        "moving_average": {"window_size": 3, "count": 2, "status": "small_sample"},
        "linear_trend": {"classification": "Stable", "slope": 0.0, "status": "ok"},
        "context_summary": {"fasting": {"status": "insufficient_data", "count": 2}},
        "time_in_range": {"within_pct": 100.0, "status": "ok"},
    }

    bad_engine = client.post(
        "/api/batch/import-result",
        json={"analysis_result": {**valid_base, "engine": "Python"}},
    )
    assert bad_engine.status_code == 422

    unsupported_schema = client.post(
        "/api/batch/import-result",
        json={"analysis_result": {**valid_base, "schema_version": "9.9.0"}},
    )
    assert unsupported_schema.status_code == 422

    missing_keys = client.post(
        "/api/batch/import-result",
        json={"analysis_result": {"engine": "MATLAB"}},
    )
    assert missing_keys.status_code == 422

    mismatched_period = client.post(
        "/api/batch/import-result",
        json={"analysis_result": {**valid_base, "period_days": 7}, "expected_period_days": 30},
    )
    assert mismatched_period.status_code == 422

    # Valid repeated import for matching period succeeds
    ok_imp = client.post(
        "/api/batch/import-result",
        json={"analysis_result": valid_base, "expected_period_days": 30, "source_filename": "matlab_result.json"},
    )
    assert ok_imp.status_code == 200
    assert ok_imp.json()["execution_mode"] == "matlab_batch_import"


# Scenario 9: CSV export works even while MATLAB is disconnected + CRUD
def test_readings_crud_and_csv_export_when_matlab_disconnected(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    isolated_bridge = MatlabBridge(matlab_dir=MATLAB_DIR)
    monkeypatch.setattr(isolated_bridge, "_detect_matlab_engine_pkg", lambda: False)
    monkeypatch.setattr(isolated_bridge, "_detect_matlab_installation", lambda: (None, None, None))
    monkeypatch.setattr(routes, "bridge", isolated_bridge)

    create_resp = client.post(
        "/api/readings",
        json={
            "glucose_mgdl": 118,
            "date": "2026-12-09",
            "time": "07:30",
            "context": "Fasting",
            "notes": "Morning test",
        },
    )
    assert create_resp.status_code == 201
    rid = create_resp.json()["id"]

    # CSV export works from store and from POST payload while MATLAB is unavailable
    csv_get = client.get("/api/export/csv")
    assert csv_get.status_code == 200
    assert "118" in csv_get.text

    csv_post = client.post("/api/export/csv", json=_sample_two_readings_payload())
    assert csv_post.status_code == 200
    assert "110.0" in csv_post.text and "130.0" in csv_post.text

    # Update & delete
    upd_resp = client.put(f"/api/readings/{rid}", json={"glucose_mgdl": 122})
    assert upd_resp.status_code == 200
    del_resp = client.delete(f"/api/readings/{rid}")
    assert del_resp.status_code == 200


def test_synthetic_sample_data_endpoint(client: TestClient) -> None:
    resp = client.get("/api/sample-data")
    assert resp.status_code == 200
    data = resp.json()
    assert data["synthetic"] is True
    assert data["count"] >= 20
