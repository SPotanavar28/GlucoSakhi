"""MATLAB Engine API and MATLAB batch CLI bridge for GlucoSakhi.

This module intentionally performs NO analytical calculations in Python.
All mathematical and statistical computations are delegated to the MATLAB
functions located in ../matlab/. If neither MATLAB Engine API for Python nor
the MATLAB CLI executable is available, an explicit MatlabUnavailableError is
raised so the UI can present an honest configuration error or batch-import
workflow.
"""

from __future__ import annotations

import importlib
import importlib.metadata
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


PROJECT_ROOT = Path(__file__).resolve().parent.parent
MATLAB_DIR = (PROJECT_ROOT / "matlab").resolve()
PLOTS_DIR = (PROJECT_ROOT / "backend" / "generated_plots").resolve()

REQUIRED_MATLAB_OUTPUT_KEYS = {
    "engine",
    "descriptive_stats",
    "moving_average",
    "linear_trend",
    "context_summary",
    "time_in_range",
}


class MatlabUnavailableError(RuntimeError):
    """Raised when neither live MATLAB Engine nor MATLAB CLI is available."""

    def __init__(self, message: str, diagnostics: Dict[str, Any]):
        super().__init__(message)
        self.diagnostics = diagnostics


class MatlabExecutionError(RuntimeError):
    """Raised when MATLAB is available but fails while executing the pipeline."""


def _sanitize_nans(obj: Any) -> Any:
    """Convert NaN/Inf floats (if any) to None for strict RFC 8259 JSON compliance."""
    if isinstance(obj, float):
        if math.isnan(obj) or math.isinf(obj):
            return None
        return obj
    if isinstance(obj, dict):
        return {k: _sanitize_nans(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitize_nans(item) for item in obj]
    return obj


def _validate_matlab_output_payload(payload: Any) -> Dict[str, Any]:
    """Verify that parsed JSON genuinely originated from MATLAB run_analysis_pipeline.m."""
    if not isinstance(payload, dict):
        raise MatlabExecutionError("MATLAB output JSON must be a JSON object.")
    missing = REQUIRED_MATLAB_OUTPUT_KEYS - set(payload.keys())
    if missing:
        raise MatlabExecutionError(
            f"MATLAB output JSON is incomplete; missing keys: {sorted(missing)}"
        )
    if str(payload.get("engine", "")).upper() != "MATLAB":
        raise MatlabExecutionError("Output JSON did not report engine == 'MATLAB'.")
    return payload


def _read_windows_registry_matlab_roots() -> List[Tuple[str, str]]:
    """Inspect Windows Registry for installed MathWorks MATLAB releases."""
    if os.name != "nt":
        return []
    try:
        import winreg  # type: ignore
    except ImportError:
        return []

    roots: List[Tuple[str, str]] = []
    reg_paths = [
        r"SOFTWARE\MathWorks\MATLAB",
        r"SOFTWARE\WOW6432Node\MathWorks\MATLAB",
    ]
    for reg_path in reg_paths:
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, reg_path) as base_key:
                idx = 0
                while True:
                    try:
                        subkey_name = winreg.EnumKey(base_key, idx)
                        idx += 1
                        with winreg.OpenKey(base_key, subkey_name) as ver_key:
                            matlab_root, _ = winreg.QueryValueEx(ver_key, "MATLABROOT")
                            if matlab_root and Path(str(matlab_root)).exists():
                                roots.append((subkey_name, str(Path(str(matlab_root)).resolve())))
                    except OSError:
                        break
        except OSError:
            continue
    return sorted(roots, reverse=True)


class MatlabBridge:
    """Thread-safe bridge to MATLAB R2022b+ via MATLAB Engine API or batch CLI."""

    def __init__(self, matlab_dir: Path = MATLAB_DIR):
        self.matlab_dir = Path(matlab_dir).resolve()
        self._engine: Any = None
        self._matlab_version: Optional[str] = None
        self._last_connection_error: Optional[str] = None
        self._lock = threading.Lock()

    def _import_matlab_engine(self) -> Any:
        """Import matlab.engine safely without being shadowed by PROJECT_ROOT/matlab/."""
        project_root_norm = os.path.normcase(str(PROJECT_ROOT.resolve()))
        cwd_norm = os.path.normcase(str(Path.cwd().resolve()))

        # If a previous import bound 'matlab' only to the local .m folder, clear it
        existing_matlab = sys.modules.get("matlab")
        if existing_matlab is not None and not hasattr(existing_matlab, "engine"):
            existing_paths = [os.path.normcase(str(Path(p).resolve())) for p in getattr(existing_matlab, "__path__", [])]
            local_matlab_norm = os.path.normcase(str(self.matlab_dir))
            if local_matlab_norm in existing_paths and len(existing_paths) == 1:
                sys.modules.pop("matlab", None)

        original_sys_path = list(sys.path)
        try:
            filtered_path: List[str] = []
            for entry in original_sys_path:
                if entry in ("", "."):
                    resolved = cwd_norm
                else:
                    try:
                        resolved = os.path.normcase(str(Path(entry).resolve()))
                    except OSError:
                        resolved = os.path.normcase(entry)
                if resolved == project_root_norm:
                    continue
                filtered_path.append(entry)

            sys.path = filtered_path
            return importlib.import_module("matlab.engine")
        finally:
            sys.path = original_sys_path

    def _detect_matlab_engine_pkg(self) -> bool:
        try:
            self._import_matlab_engine()
            return True
        except ImportError:
            # Also check distribution metadata in case import failed for DLL/runtime reasons
            try:
                importlib.metadata.version("matlabengine")
                return True
            except importlib.metadata.PackageNotFoundError:
                return False

    def _detect_matlab_installation(self) -> Tuple[Optional[str], Optional[str], Optional[str]]:
        """Detect (executable_path, install_root, detected_release_version)."""
        env_bin = os.environ.get("MATLAB_EXECUTABLE")
        if env_bin and Path(env_bin).is_file():
            exe = str(Path(env_bin).resolve())
            return exe, str(Path(exe).parent.parent), None

        env_root = os.environ.get("MATLAB_ROOT")
        if env_root and Path(env_root).exists():
            root_path = Path(env_root).resolve()
            exe_name = "matlab.exe" if os.name == "nt" else "matlab"
            candidate = root_path / "bin" / exe_name
            if candidate.is_file():
                return str(candidate), str(root_path), None
            return None, str(root_path), None

        found_on_path = shutil.which("matlab")
        if found_on_path:
            exe_path = Path(found_on_path).resolve()
            return str(exe_path), str(exe_path.parent.parent), None

        # Check Windows Registry
        for rel_ver, reg_root in _read_windows_registry_matlab_roots():
            candidate = Path(reg_root) / "bin" / "matlab.exe"
            if candidate.is_file():
                return str(candidate), reg_root, rel_ver

        # Check standard installation roots
        search_roots = (
            [Path("C:/Program Files/MATLAB"), Path("C:/MATLAB"), Path("D:/MATLAB")]
            if os.name == "nt"
            else [Path("/usr/local/MATLAB"), Path("/opt/MATLAB")]
        )
        exe_name = "matlab.exe" if os.name == "nt" else "matlab"
        for base in search_roots:
            if base.exists():
                for release_dir in sorted(base.iterdir(), reverse=True):
                    candidate = release_dir / "bin" / exe_name
                    if candidate.is_file():
                        return str(candidate.resolve()), str(release_dir.resolve()), release_dir.name

        return None, None, None

    def _detect_matlab_cli(self) -> Optional[str]:
        exe, _, _ = self._detect_matlab_installation()
        return exe

    def build_batch_command_template(
        self,
        input_csv_path: str = "glucosakhi_readings.csv",
        output_json_path: str = "matlab_result.json",
    ) -> str:
        """Build a valid matlab -batch command using absolute MATLAB project directory path."""
        escaped_matlab_dir = str(self.matlab_dir).replace("'", "''")
        return (
            f'matlab -batch "addpath(\'{escaped_matlab_dir}\'); '
            f"run_analysis_pipeline('{input_csv_path}', '', '{output_json_path}');\""
        )

    def get_status(self) -> Dict[str, Any]:
        engine_pkg = self._detect_matlab_engine_pkg()
        exe_path, install_path, detected_rel = self._detect_matlab_installation()
        matlab_installed = (exe_path is not None) or (install_path is not None) or (self._engine is not None)
        scripts_present = (self.matlab_dir / "run_analysis_pipeline.m").is_file()

        if engine_pkg and (matlab_installed or self._engine is not None):
            mode_available = "live_matlab_engine"
        elif exe_path is not None:
            mode_available = "matlab_batch_cli"
        else:
            mode_available = "unavailable"

        last_err = self._last_connection_error
        if last_err is None and mode_available == "unavailable":
            if not matlab_installed and not engine_pkg:
                last_err = (
                    "MATLAB is not installed on this machine (no matlab executable or installation found), "
                    "and the MATLAB Engine API for Python ('matlabengine') is not installed."
                )
            elif not engine_pkg:
                last_err = "MATLAB Engine API for Python ('matlabengine') is not installed."
            elif exe_path is None:
                last_err = "MATLAB executable was not found on PATH, MATLAB_EXECUTABLE, or standard install folders."

        return {
            "matlab_installed": matlab_installed,
            "matlab_install_path": install_path,
            "matlab_executable_path": exe_path,
            "matlab_cli_path": exe_path,
            "matlab_cli_available": exe_path is not None,
            "matlab_engine_installed": engine_pkg,
            "engine_connected": self._engine is not None,
            "matlab_online_available": True,
            "matlab_online_connected_to_backend": False,
            "matlab_online_url": "https://matlab.mathworks.com/",
            "execution_method": (
                "Live MATLAB Engine"
                if mode_available == "live_matlab_engine"
                else "MATLAB Batch CLI"
                if mode_available == "matlab_batch_cli"
                else "Manual MATLAB Batch Processing"
            ),
            "matlab_version": self._matlab_version or detected_rel,
            "last_connection_error": last_err,
            "matlab_dir": str(self.matlab_dir),
            "matlab_scripts_present": scripts_present,
            "execution_mode_available": mode_available,
            "batch_command_template": self.build_batch_command_template(),
            "setup_instructions": [
                "Export patient readings from GlucoSakhi as CSV (glucosakhi_readings.csv).",
                "Open MATLAB Online (https://matlab.mathworks.com/) in your browser.",
                "Upload the MATLAB scripts from matlab/ and glucosakhi_readings.csv.",
                "Run: run_analysis_pipeline('glucosakhi_readings.csv', 30, 'matlab_result.json')",
                "Download matlab_result.json and import it back into GlucoSakhi.",
            ],
        }

    def connect_engine(self, force_retry: bool = False) -> Dict[str, Any]:
        """Attempt to establish (or verify) a genuine MATLAB Engine session."""
        if not (self.matlab_dir / "run_analysis_pipeline.m").is_file():
            err_msg = f"MATLAB pipeline script not found at {self.matlab_dir / 'run_analysis_pipeline.m'}."
            self._last_connection_error = err_msg
            raise MatlabExecutionError(err_msg)

        with self._lock:
            try:
                matlab_eng_mod = self._import_matlab_engine()
            except ImportError as exc:
                exe_path, install_path, _ = self._detect_matlab_installation()
                if exe_path or install_path:
                    msg = (
                        f"MATLAB was detected at '{install_path or exe_path}', but the MATLAB Engine API "
                        f"for Python ('matlabengine') could not be imported: {exc}. "
                        "Install it from '<MATLAB_ROOT>/extern/engines/python'."
                    )
                else:
                    msg = (
                        "MATLAB is not installed and the MATLAB Engine API for Python ('matlabengine') "
                        f"could not be imported: {exc}."
                    )
                self._engine = None
                self._last_connection_error = msg
                raise MatlabUnavailableError(msg, diagnostics=self.get_status()) from exc

            if self._engine is not None and not force_retry:
                try:
                    self._matlab_version = str(self._engine.version(nargout=1))
                    self._last_connection_error = None
                    return self.get_status()
                except Exception:
                    self._engine = None

            if force_retry and self._engine is not None:
                try:
                    self._engine.quit()
                except Exception:
                    pass
                self._engine = None

            try:
                eng = matlab_eng_mod.start_matlab()
                eng.addpath(str(self.matlab_dir), nargout=0)
                pipeline_path = str(eng.which("run_analysis_pipeline", nargout=1))
                if not pipeline_path:
                    raise MatlabExecutionError(
                        f"MATLAB started but could not locate run_analysis_pipeline.m in {self.matlab_dir}."
                    )
                self._matlab_version = str(eng.version(nargout=1))
                self._engine = eng
                self._last_connection_error = None
                return self.get_status()
            except MatlabExecutionError as exc:
                self._engine = None
                self._last_connection_error = str(exc)
                raise
            except Exception as exc:
                self._engine = None
                err_msg = f"Failed to start MATLAB Engine session: {exc}"
                self._last_connection_error = err_msg
                raise MatlabUnavailableError(err_msg, diagnostics=self.get_status()) from exc

    def _get_or_start_engine(self) -> Any:
        if self._engine is None:
            self.connect_engine(force_retry=False)
        return self._engine

    def run_batch_cli(
        self,
        readings: List[Dict[str, Any]],
        config: Dict[str, Any],
        cli_path: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Execute matlab/run_analysis_pipeline.m via `matlab -batch` using absolute paths."""
        resolved_cli = cli_path or self._detect_matlab_cli()
        if not resolved_cli or not Path(resolved_cli).is_file():
            status = self.get_status()
            raise MatlabUnavailableError(
                "MATLAB executable was not found; cannot execute MATLAB batch processing.",
                diagnostics=status,
            )

        PLOTS_DIR.mkdir(parents=True, exist_ok=True)
        run_id = uuid.uuid4().hex[:12]

        with tempfile.TemporaryDirectory(prefix="glucosakhi_matlab_batch_") as tmpdir:
            tmp_path = Path(tmpdir).resolve()
            input_json = (tmp_path / "readings_input.json").resolve()
            cfg_json = (tmp_path / "analysis_config.json").resolve()
            output_json = (tmp_path / "analysis_output.json").resolve()

            include_plot = bool(config.get("include_plot", False))
            plot_file = (PLOTS_DIR / f"trend_{run_id}.png").resolve()
            plot_arg = str(plot_file) if include_plot else ""

            with input_json.open("w", encoding="utf-8") as f:
                json.dump({"readings": readings}, f, ensure_ascii=False)

            cfg_payload = dict(config)
            cfg_payload["execution_mode"] = "matlab_batch_cli"
            with cfg_json.open("w", encoding="utf-8") as f:
                json.dump(cfg_payload, f, ensure_ascii=False)

            escaped_matlab_dir = str(self.matlab_dir).replace("'", "''")
            escaped_in = str(input_json).replace("'", "''")
            escaped_cfg = str(cfg_json).replace("'", "''")
            escaped_out = str(output_json).replace("'", "''")
            escaped_plot = plot_arg.replace("'", "''")

            batch_expr = (
                f"addpath('{escaped_matlab_dir}'); "
                f"run_analysis_pipeline('{escaped_in}', '{escaped_cfg}', '{escaped_out}', '{escaped_plot}');"
            )
            try:
                proc = subprocess.run(
                    [str(Path(resolved_cli).resolve()), "-batch", batch_expr],
                    capture_output=True,
                    text=True,
                    timeout=120,
                    check=False,
                )
            except Exception as exc:
                self._last_connection_error = f"Failed to launch MATLAB batch CLI: {exc}"
                raise MatlabExecutionError(self._last_connection_error) from exc

            if proc.returncode != 0:
                err_detail = (proc.stderr or proc.stdout or "").strip()
                self._last_connection_error = (
                    f"MATLAB batch execution exited with code {proc.returncode}: {err_detail}"
                )
                raise MatlabExecutionError(self._last_connection_error)

            if not output_json.is_file():
                self._last_connection_error = "MATLAB batch execution finished without producing output JSON."
                raise MatlabExecutionError(self._last_connection_error)

            try:
                with output_json.open("r", encoding="utf-8") as f:
                    raw_result = json.load(f)
            except (json.JSONDecodeError, OSError) as exc:
                raise MatlabExecutionError(f"MATLAB produced invalid JSON output: {exc}") from exc

            validated = _validate_matlab_output_payload(raw_result)
            sanitized = _sanitize_nans(validated)
            self._matlab_version = sanitized.get("matlab_version") or self._matlab_version
            self._last_connection_error = None
            sanitized["batch_diagnostics"] = {
                "returncode": proc.returncode,
                "stdout": proc.stdout,
                "stderr": proc.stderr,
            }
            if include_plot and plot_file.is_file():
                sanitized["plot_url"] = f"/api/plots/{plot_file.name}"
            return sanitized

    def run_analysis(self, readings: List[Dict[str, Any]], config: Dict[str, Any]) -> Dict[str, Any]:
        """Execute matlab/run_analysis_pipeline.m and return decoded JSON output."""
        status = self.get_status()
        if not status["matlab_scripts_present"]:
            raise MatlabExecutionError(
                f"MATLAB pipeline script not found at {self.matlab_dir / 'run_analysis_pipeline.m'}."
            )

        if status["execution_mode_available"] == "unavailable":
            raise MatlabUnavailableError(
                status["last_connection_error"]
                or "MATLAB Engine API for Python and the MATLAB executable are not available in this environment. "
                "GlucoSakhi will not substitute Python or JavaScript statistics for MATLAB calculations.",
                diagnostics=status,
            )

        if status["execution_mode_available"] == "matlab_batch_cli":
            return self.run_batch_cli(readings, config, cli_path=status["matlab_executable_path"])

        PLOTS_DIR.mkdir(parents=True, exist_ok=True)
        run_id = uuid.uuid4().hex[:12]

        with tempfile.TemporaryDirectory(prefix="glucosakhi_matlab_") as tmpdir:
            tmp_path = Path(tmpdir).resolve()
            input_json = (tmp_path / "readings_input.json").resolve()
            cfg_json = (tmp_path / "analysis_config.json").resolve()
            output_json = (tmp_path / "analysis_output.json").resolve()

            include_plot = bool(config.get("include_plot", False))
            plot_file = (PLOTS_DIR / f"trend_{run_id}.png").resolve()
            plot_arg = str(plot_file) if include_plot else ""

            with input_json.open("w", encoding="utf-8") as f:
                json.dump({"readings": readings}, f, ensure_ascii=False)

            cfg_payload = dict(config)
            cfg_payload["execution_mode"] = "live_matlab_engine"
            with cfg_json.open("w", encoding="utf-8") as f:
                json.dump(cfg_payload, f, ensure_ascii=False)

            with self._lock:
                try:
                    eng = self._get_or_start_engine()
                    eng.addpath(str(self.matlab_dir), nargout=0)
                    eng.run_analysis_pipeline(
                        str(input_json),
                        str(cfg_json),
                        str(output_json),
                        plot_arg,
                        nargout=1,
                    )
                except MatlabUnavailableError:
                    raise
                except Exception as exc:
                    self._engine = None
                    self._last_connection_error = f"Live MATLAB Engine execution failed: {exc}"
                    raise MatlabExecutionError(self._last_connection_error) from exc

            if not output_json.is_file():
                raise MatlabExecutionError("MATLAB finished without producing output JSON.")

            try:
                with output_json.open("r", encoding="utf-8") as f:
                    raw_result = json.load(f)
            except (json.JSONDecodeError, OSError) as exc:
                raise MatlabExecutionError(f"MATLAB produced invalid JSON output: {exc}") from exc

            validated = _validate_matlab_output_payload(raw_result)
            sanitized = _sanitize_nans(validated)
            self._matlab_version = sanitized.get("matlab_version") or self._matlab_version
            self._last_connection_error = None
            if include_plot and plot_file.is_file():
                sanitized["plot_url"] = f"/api/plots/{plot_file.name}"
            return sanitized


bridge = MatlabBridge()
