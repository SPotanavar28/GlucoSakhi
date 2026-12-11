import { describe, expect, it, beforeEach } from 'vitest';
import { exportReadingsToCsv, importReadingsFromCsv } from '../csv';
import {
  formatAnalysisNumber,
  loadCachedAnalysesByPeriod,
  loadReadingsFromStorage,
  parseJsonBackupPayload,
  saveCachedAnalysesByPeriod,
  saveReadingsToStorage,
  validateAndSanitizeReading,
} from '../storage';
import { buildReadingExplanationText } from '../../accessibility/speech';
import { importMatlabBatchResult } from '../api';

// Simple localStorage mock for node Vitest environment
const mockStore: Record<string, string> = {};
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => mockStore[k] ?? null,
    setItem: (k: string, v: string) => {
      mockStore[k] = v;
    },
    removeItem: (k: string) => {
      delete mockStore[k];
    },
    clear: () => {
      for (const k of Object.keys(mockStore)) delete mockStore[k];
    },
  },
  configurable: true,
});

describe('GlucoSakhi storage, CSV, and speech utilities', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('validates and rejects malformed glucose readings', () => {
    expect(validateAndSanitizeReading({ glucose_mgdl: -10, date: '2026-12-10', time: '08:00' })).toBeNull();
    expect(validateAndSanitizeReading({ glucose_mgdl: 120, date: 'bad-date', time: '08:00' })).toBeNull();
    const valid = validateAndSanitizeReading({
      id: 't1',
      glucose_mgdl: 120,
      date: '2026-12-10',
      time: '08:00',
      context: 'Fasting',
      notes: 'Test note',
    });
    expect(valid).not.toBeNull();
    expect(valid?.glucose_mgdl).toBe(120);
  });

  it('recovers from corrupt primary localStorage using rolling backup', () => {
    const sample = validateAndSanitizeReading({
      id: 'rec_1',
      glucose_mgdl: 112,
      date: '2026-12-10',
      time: '07:15',
      context: 'Fasting',
      notes: '',
    })!;
    saveReadingsToStorage([sample]);
    localStorage.setItem('glucosakhi_readings_v1', '{CORRUPT_JSON');

    const loaded = loadReadingsFromStorage();
    expect(loaded.recoveredFromCorruption).toBe(true);
    expect(loaded.readings).toHaveLength(1);
    expect(loaded.readings[0].id).toBe('rec_1');
  });

  it('round-trips readings through CSV export and import', () => {
    const r = validateAndSanitizeReading({
      id: 'csv_1',
      glucose_mgdl: 145,
      date: '2026-12-09',
      time: '14:30',
      context: '2-Hour After Meal',
      notes: 'Post-lunch, mild walk',
    })!;
    const csv = exportReadingsToCsv([r]);
    const parsed = importReadingsFromCsv(csv);
    expect(parsed.skippedRows).toBe(0);
    expect(parsed.readings).toHaveLength(1);
    expect(parsed.readings[0].glucose_mgdl).toBe(145);
    expect(parsed.readings[0].notes).toBe('Post-lunch, mild walk');
  });

  it('validates JSON backup restoration', () => {
    const backup = JSON.stringify({
      app: 'GlucoSakhi',
      readings: [
        { id: 'b1', glucose_mgdl: 105, date: '2026-12-08', time: '07:00', context: 'Fasting' },
      ],
    });
    const out = parseJsonBackupPayload(backup);
    expect(out.readings).toHaveLength(1);
    expect(out.readings[0].id).toBe('b1');
  });

  it('builds English and Kannada voice explanations accurately', () => {
    const enText = buildReadingExplanationText({
      language: 'en',
      valueDisplay: '120',
      unit: 'mg/dL',
      status: 'within',
      lowDisplay: '70',
      highDisplay: '180',
      trendClassification: 'Stable',
    });
    expect(enText).toContain('120');
    expect(enText).toContain('within your configured target range');

    const knText = buildReadingExplanationText({
      language: 'kn',
      valueDisplay: '120',
      unit: 'mg/dL',
      status: 'within',
      lowDisplay: '70',
      highDisplay: '180',
      trendClassification: 'Stable',
    });
    expect(knText).toContain('120');
    expect(knText).toContain('ಗುರಿ ವ್ಯಾಪ್ತಿ');
  });

  it('distinguishes missing null values from zero values and validates MATLAB batch JSON strictly', async () => {
    expect(formatAnalysisNumber(0, 'mg/dL', 1)).toBe('0.0');
    expect(formatAnalysisNumber(null, 'mg/dL', 1)).toBe('—');
    expect(formatAnalysisNumber(undefined, 'mg/dL', 1)).toBe('—');

    // Reject impossible calendar date
    expect(
      validateAndSanitizeReading({
        glucose_mgdl: 120,
        date: '2026-02-30',
        time: '08:00',
        context: 'Fasting',
      })
    ).toBeNull();

    // Reject non-MATLAB, unsupported schema, and mismatched period
    await expect(
      importMatlabBatchResult({ engine: 'NotMATLAB' }, 'bad.json', 30)
    ).rejects.toThrow(/MATLAB/);

    const validResult = {
      schema_version: '1.0.0',
      engine: 'MATLAB',
      matlab_version: '24.2.0 (R2024b)',
      generated_at_utc: '2026-12-10T10:00:00Z',
      period_days: 30,
      descriptive_stats: { count: 2, mean: 120, status: 'ok' },
      moving_average: { window_size: 3, count: 2, status: 'small_sample' },
      linear_trend: { classification: 'Stable', slope: 0, status: 'ok' },
      context_summary: { fasting: { status: 'insufficient_data', count: 2 } },
      time_in_range: { within_pct: 100, status: 'ok' },
    };

    await expect(
      importMatlabBatchResult({ ...validResult, schema_version: '9.0.0' }, 'old.json', 30)
    ).rejects.toThrow(/schema/i);

    await expect(
      importMatlabBatchResult({ ...validResult, period_days: 7 }, '7d.json', 30)
    ).rejects.toThrow(/Mismatched analysis period/i);

    // Valid import + per-period storage isolation (supports both Python and MATLAB engines)
    const env = await importMatlabBatchResult(validResult, 'matlab_result.json', 30);
    expect(env.execution_mode).toBe('matlab_batch_import');
    const pythonEnv = {
      ...env,
      engine: 'Python' as const,
      execution_mode: 'python_analysis_engine' as const,
      result: { ...env.result, engine: 'Python' as const, period_days: 7 },
    };
    saveCachedAnalysesByPeriod({ 30: env, 7: pythonEnv });
    const reloaded = loadCachedAnalysesByPeriod();
    expect(reloaded[30]?.result.period_days).toBe(30);
    expect(reloaded[7]?.result.engine).toBe('Python');
    expect(reloaded[14]).toBeUndefined();
  });
});
