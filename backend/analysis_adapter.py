"""Pluggable Analysis Engine Adapter for GlucoSakhi.

Provides a clean interface (`AnalysisEngineAdapter`) so the active website
calculation engine can run via Python (`PythonAnalysisAdapter`) today while
allowing a genuine `MatlabEngineAdapter` to be swapped in when MATLAB R2022b+
and MATLAB Engine API are installed—without changing frontend code.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, Dict, List

from analysis_service import PYTHON_ENGINE_LABEL, run_python_analysis_pipeline
from matlab_bridge import MatlabBridge, bridge as default_matlab_bridge


class AnalysisEngineAdapter(ABC):
    """Abstract adapter interface for GlucoSakhi analytical engines."""

    @property
    @abstractmethod
    def engine_name(self) -> str:
        ...

    @property
    @abstractmethod
    def execution_mode(self) -> str:
        ...

    @property
    @abstractmethod
    def engine_label(self) -> str:
        ...

    @abstractmethod
    def analyze(self, readings: List[Dict[str, Any]], config: Dict[str, Any]) -> Dict[str, Any]:
        ...


class PythonAnalysisAdapter(AnalysisEngineAdapter):
    """Automatic Python calculation adapter mirroring the MATLAB modules."""

    @property
    def engine_name(self) -> str:
        return "Python"

    @property
    def execution_mode(self) -> str:
        return "python_analysis_engine"

    @property
    def engine_label(self) -> str:
        return PYTHON_ENGINE_LABEL

    def analyze(self, readings: List[Dict[str, Any]], config: Dict[str, Any]) -> Dict[str, Any]:
        return run_python_analysis_pipeline(readings, config)


class MatlabEngineAdapter(AnalysisEngineAdapter):
    """Live MATLAB Engine adapter delegating calculations to matlab/*.m."""

    def __init__(self, matlab_bridge: MatlabBridge = default_matlab_bridge):
        self._bridge = matlab_bridge

    @property
    def engine_name(self) -> str:
        return "MATLAB"

    @property
    def execution_mode(self) -> str:
        return "live_matlab_engine"

    @property
    def engine_label(self) -> str:
        return "Live MATLAB Engine – executed directly via MATLAB R2022b+."

    def analyze(self, readings: List[Dict[str, Any]], config: Dict[str, Any]) -> Dict[str, Any]:
        result = self._bridge.run_analysis(readings, config)
        result.setdefault("engine", "MATLAB")
        result.setdefault("engine_label", self.engine_label)
        return result


def get_active_engine_adapter(
    prefer_matlab: bool = False,
    matlab_bridge: MatlabBridge = default_matlab_bridge,
) -> AnalysisEngineAdapter:
    """Return the active engine adapter.

    Defaults to `PythonAnalysisAdapter` so the website operates automatically
    without MATLAB Desktop. When `prefer_matlab=True` AND a genuine live MATLAB
    Engine or CLI is available, returns `MatlabEngineAdapter`.
    """
    if prefer_matlab:
        status = matlab_bridge.get_status()
        if status.get("execution_mode_available") in ("live_matlab_engine", "matlab_batch_cli"):
            return MatlabEngineAdapter(matlab_bridge)
    return PythonAnalysisAdapter()
