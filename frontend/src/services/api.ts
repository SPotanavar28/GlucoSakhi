import {
  AnalysisEnvelope,
  GlucoseReading,
  GlucoseUnit,
  MatlabAnalysisResult,
  MatlabHealthStatus,
  MatlabUnavailableInfo,
  PeriodDays,
} from '../types/glucosakhi';

const API_BASE = '/api';

export class MatlabAnalysisError extends Error {
  public readonly info: MatlabUnavailableInfo;

  constructor(info: MatlabUnavailableInfo) {
    super(info.message);
    this.name = 'MatlabAnalysisError';
    this.info = info;
  }
}

export async function fetchBackendHealth(): Promise<{
  online: boolean;
  matlab?: MatlabHealthStatus;
}> {
  try {
    const res = await fetch(`${API_BASE}/matlab/status`);
    if (res.ok) {
      const statusData = (await res.json()) as MatlabHealthStatus;
      return { online: true, matlab: statusData };
    }
    const fallback = await fetch(`${API_BASE}/health`);
    if (!fallback.ok) return { online: false };
    const data = await fallback.json();
    return { online: true, matlab: data.matlab };
  } catch {
    return { online: false };
  }
}

export async function connectMatlabEngine(): Promise<{
  online: boolean;
  connected: boolean;
  message: string;
  status?: MatlabHealthStatus;
}> {
  try {
    const res = await fetch(`${API_BASE}/matlab/connect`, { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.connected) {
      return {
        online: true,
        connected: true,
        message: data.message || 'Connected to MATLAB Engine.',
        status: data.status as MatlabHealthStatus,
      };
    }
    return {
      online: true,
      connected: false,
      message: data.message || 'MATLAB Engine is unavailable.',
      status: data.status as MatlabHealthStatus,
    };
  } catch {
    return {
      online: false,
      connected: false,
      message:
        'FastAPI backend is unreachable. Start the backend server (uvicorn main:app) to connect to MATLAB.',
    };
  }
}

export async function fetchSyntheticSampleReadings(): Promise<GlucoseReading[]> {
  const res = await fetch(`${API_BASE}/sample-data`);
  if (!res.ok) {
    throw new Error('Could not load synthetic sample dataset from backend.');
  }
  const data = await res.json();
  return data.readings as GlucoseReading[];
}

export async function syncReadingCreate(reading: GlucoseReading): Promise<void> {
  try {
    await fetch(`${API_BASE}/readings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: reading.id,
        glucose_mgdl: reading.glucose_mgdl,
        date: reading.date,
        time: reading.time,
        context: reading.context,
        notes: reading.notes,
      }),
    });
  } catch {
    // Local-first storage still succeeds if backend is offline
  }
}

export async function syncReadingUpdate(reading: GlucoseReading): Promise<void> {
  try {
    await fetch(`${API_BASE}/readings/${encodeURIComponent(reading.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        glucose_mgdl: reading.glucose_mgdl,
        date: reading.date,
        time: reading.time,
        context: reading.context,
        notes: reading.notes,
      }),
    });
  } catch {
    // Local-first storage still succeeds
  }
}

export async function syncReadingDelete(id: string): Promise<void> {
  try {
    await fetch(`${API_BASE}/readings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch {
    // Local-first storage still succeeds
  }
}

export async function runMatlabAnalysis(params: {
  readings: GlucoseReading[];
  periodDays: PeriodDays;
  lowTargetMgdl: number | null;
  highTargetMgdl: number | null;
  unit: GlucoseUnit;
  stableThreshold: number;
  includePlot?: boolean;
}): Promise<AnalysisEnvelope> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        readings: params.readings,
        config: {
          period_days: params.periodDays,
          low_target: params.lowTargetMgdl,
          high_target: params.highTargetMgdl,
          moving_average_window: 3,
          stable_threshold: params.stableThreshold,
          unit: params.unit,
          include_plot: Boolean(params.includePlot),
        },
      }),
    });
  } catch {
    throw new MatlabAnalysisError({
      code: 'BACKEND_OFFLINE',
      message:
        'FastAPI backend is unreachable. Start the backend server (uvicorn main:app --app-dir backend) to run automatic blood glucose analysis.',
    });
  }

  if (res.status === 503) {
    const errBody = await res.json();
    throw new MatlabAnalysisError({
      code: 'MATLAB_UNAVAILABLE',
      message: errBody.message || 'MATLAB Engine is unavailable in this environment.',
      diagnostics: errBody.diagnostics,
      batch_instructions: errBody.batch_instructions,
    });
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Analysis request failed (${res.status}): ${text}`);
  }

  return (await res.json()) as AnalysisEnvelope;
}

const SUPPORTED_SCHEMA_VERSIONS = ['1.0.0', '1.0'];

export function validateMatlabBatchJsonClient(
  rawJson: Record<string, unknown>,
  expectedPeriodDays?: PeriodDays
): void {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    throw new Error('Invalid JSON structure: expected a MATLAB analysis JSON object.');
  }
  if (String(rawJson.engine || '').toUpperCase() !== 'MATLAB') {
    throw new Error(
      "Incomplete or non-MATLAB JSON: missing valid MATLAB execution metadata (engine == 'MATLAB')."
    );
  }
  const schemaVersion = String(rawJson.schema_version || '').trim();
  if (!schemaVersion) {
    throw new Error(
      "Unsupported JSON schema: missing 'schema_version'. Re-run GlucoSakhi's updated run_analysis_pipeline.m (schema_version 1.0.0)."
    );
  }
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(schemaVersion)) {
    throw new Error(
      `Unsupported JSON schema version '${schemaVersion}'. Supported versions: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')}.`
    );
  }
  if (!rawJson.matlab_version || !rawJson.generated_at_utc) {
    throw new Error(
      'Incomplete MATLAB metadata: missing matlab_version or generated_at_utc execution timestamp.'
    );
  }
  const requiredObjKeys = [
    'descriptive_stats',
    'moving_average',
    'linear_trend',
    'context_summary',
    'time_in_range',
  ];
  for (const k of requiredObjKeys) {
    if (!rawJson[k] || typeof rawJson[k] !== 'object' || Array.isArray(rawJson[k])) {
      throw new Error(`Incomplete MATLAB results: missing or invalid '${k}' section.`);
    }
  }
  if (
    expectedPeriodDays !== undefined &&
    rawJson.period_days !== undefined &&
    String(rawJson.period_days) !== String(expectedPeriodDays)
  ) {
    throw new Error(
      `Mismatched analysis period: MATLAB JSON was generated for '${rawJson.period_days}' days, but '${expectedPeriodDays}' days is currently selected.`
    );
  }
}

export async function importMatlabBatchResult(
  rawJson: Record<string, unknown>,
  filename: string,
  expectedPeriodDays?: PeriodDays
): Promise<AnalysisEnvelope> {
  // Always validate schema, MATLAB metadata, and period match upfront
  validateMatlabBatchJsonClient(rawJson, expectedPeriodDays);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/batch/import-result`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        analysis_result: rawJson,
        source_filename: filename,
        expected_period_days: expectedPeriodDays,
      }),
    });
  } catch {
    const result = {
      ...(rawJson as unknown as MatlabAnalysisResult),
      execution_mode: 'matlab_batch_import' as const,
      imported_source: filename,
    };
    return {
      analysis_id: `batch_local_${Date.now()}`,
      execution_mode: 'matlab_batch_import',
      created_at: new Date().toISOString(),
      result,
    };
  }

  if (res.ok) {
    return (await res.json()) as AnalysisEnvelope;
  }

  let errMsg = 'Invalid MATLAB batch JSON file.';
  try {
    const err = await res.json();
    if (typeof err.detail === 'string') {
      errMsg = err.detail;
    } else if (Array.isArray(err.detail) && err.detail[0]?.msg) {
      errMsg = String(err.detail[0].msg);
    }
  } catch {
    // Ignore parse error
  }
  throw new Error(errMsg);
}
