import {
  AnalysisEnvelope,
  GlucoseReading,
  GlucoseUnit,
  PeriodDays,
  ReadingContext,
  UserSettings,
} from '../types/glucosakhi';

const READINGS_KEY = 'glucosakhi_readings_v1';
const READINGS_BACKUP_KEY = 'glucosakhi_readings_backup_v1';
const SETTINGS_KEY = 'glucosakhi_settings_v1';
const ANALYSIS_KEY = 'glucosakhi_latest_analysis_v1';
const ANALYSIS_BY_PERIOD_KEY = 'glucosakhi_analyses_by_period_v1';

export const MGDL_PER_MMOLL = 18.0182;

export const DEFAULT_SETTINGS: UserSettings = {
  onboarded: false,
  displayName: '',
  age: '',
  unit: 'mg/dL',
  targetLowMgdl: null,
  targetHighMgdl: null,
  language: 'en',
  mode: 'simple',
  textSize: 'normal',
  voiceEnabled: true,
  voiceRate: 0.92,
  stableThresholdMgdlPerDay: 0.5,
};

const VALID_CONTEXTS: ReadingContext[] = [
  'Fasting',
  'Before Meal',
  '1-Hour After Meal',
  '2-Hour After Meal',
  'Other',
];

export function formatGlucoseValue(mgdlValue: number | null | undefined, unit: GlucoseUnit): string {
  if (mgdlValue === null || mgdlValue === undefined || Number.isNaN(mgdlValue)) return '—';
  if (unit === 'mmol/L') {
    return (mgdlValue / MGDL_PER_MMOLL).toFixed(1);
  }
  return Math.round(mgdlValue).toString();
}

export function formatAnalysisNumber(
  valueFromMatlab: number | null | undefined,
  unit: GlucoseUnit,
  decimals = 1
): string {
  if (valueFromMatlab === null || valueFromMatlab === undefined || Number.isNaN(valueFromMatlab)) {
    return '—';
  }
  if (unit === 'mmol/L') {
    return valueFromMatlab.toFixed(Math.max(1, decimals));
  }
  return valueFromMatlab.toFixed(decimals);
}

export function toTimestampSeconds(dateStr: string, timeStr: string): number {
  const iso = `${dateStr.trim()}T${timeStr.trim()}:00Z`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms / 1000 : Date.now() / 1000;
}

export function validateAndSanitizeReading(raw: unknown): GlucoseReading | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const glucose = Number(r.glucose_mgdl);
  const date = typeof r.date === 'string' ? r.date.trim() : '';
  const time = typeof r.time === 'string' ? r.time.trim() : '00:00';
  const context = VALID_CONTEXTS.includes(r.context as ReadingContext)
    ? (r.context as ReadingContext)
    : 'Other';

  if (!Number.isFinite(glucose) || glucose <= 0 || glucose > 1200) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return null;
  }
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const [hh, mm] = time.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;

  const ts =
    typeof r.timestamp === 'number' && Number.isFinite(r.timestamp)
      ? r.timestamp
      : toTimestampSeconds(date, time);

  const nowIso = new Date().toISOString();
  return {
    id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `gs_${Math.random().toString(36).slice(2, 10)}`,
    glucose_mgdl: Math.round(glucose * 10) / 10,
    date,
    time,
    context,
    notes: typeof r.notes === 'string' ? r.notes.slice(0, 500) : '',
    timestamp: ts,
    created_at: typeof r.created_at === 'string' ? r.created_at : nowIso,
    updated_at: typeof r.updated_at === 'string' ? r.updated_at : nowIso,
  };
}

export function loadReadingsFromStorage(): {
  readings: GlucoseReading[];
  recoveredFromCorruption: boolean;
} {
  try {
    const raw = localStorage.getItem(READINGS_KEY);
    if (!raw) return { readings: [], recoveredFromCorruption: false };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Corrupt readings format');
    const clean = parsed
      .map(validateAndSanitizeReading)
      .filter((item): item is GlucoseReading => item !== null)
      .sort((a, b) => b.timestamp - a.timestamp);
    return { readings: clean, recoveredFromCorruption: false };
  } catch {
    // Attempt recovery from rolling shadow backup
    try {
      const backupRaw = localStorage.getItem(READINGS_BACKUP_KEY);
      if (backupRaw) {
        const parsedBackup = JSON.parse(backupRaw);
        if (Array.isArray(parsedBackup)) {
          const clean = parsedBackup
            .map(validateAndSanitizeReading)
            .filter((item): item is GlucoseReading => item !== null)
            .sort((a, b) => b.timestamp - a.timestamp);
          localStorage.setItem(READINGS_KEY, JSON.stringify(clean));
          return { readings: clean, recoveredFromCorruption: true };
        }
      }
    } catch {
      // Ignore secondary failure
    }
    return { readings: [], recoveredFromCorruption: true };
  }
}

export function saveReadingsToStorage(readings: GlucoseReading[]): void {
  const sorted = [...readings].sort((a, b) => b.timestamp - a.timestamp);
  const serialized = JSON.stringify(sorted);
  localStorage.setItem(READINGS_KEY, serialized);
  localStorage.setItem(READINGS_BACKUP_KEY, serialized);
}

export function loadSettingsFromStorage(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      targetLowMgdl:
        typeof parsed.targetLowMgdl === 'number' && Number.isFinite(parsed.targetLowMgdl)
          ? parsed.targetLowMgdl
          : null,
      targetHighMgdl:
        typeof parsed.targetHighMgdl === 'number' && Number.isFinite(parsed.targetHighMgdl)
          ? parsed.targetHighMgdl
          : null,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettingsToStorage(settings: UserSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadCachedAnalysesByPeriod(): Partial<Record<PeriodDays, AnalysisEnvelope>> {
  try {
    const raw = localStorage.getItem(ANALYSIS_BY_PERIOD_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, AnalysisEnvelope>;
    const clean: Partial<Record<PeriodDays, AnalysisEnvelope>> = {};
    for (const p of [7, 14, 30, 90] as PeriodDays[]) {
      const candidate = parsed[String(p)];
      if (
        (candidate?.result?.engine === 'Python' || candidate?.result?.engine === 'MATLAB') &&
        String(candidate.result.period_days) === String(p)
      ) {
        clean[p] = candidate;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveCachedAnalysesByPeriod(
  byPeriod: Partial<Record<PeriodDays, AnalysisEnvelope>>
): void {
  const keys = Object.keys(byPeriod);
  if (keys.length === 0) {
    localStorage.removeItem(ANALYSIS_BY_PERIOD_KEY);
    localStorage.removeItem(ANALYSIS_KEY);
    return;
  }
  localStorage.setItem(ANALYSIS_BY_PERIOD_KEY, JSON.stringify(byPeriod));
}

export function clearAllLocalData(): void {
  localStorage.removeItem(READINGS_KEY);
  localStorage.removeItem(READINGS_BACKUP_KEY);
  localStorage.removeItem(SETTINGS_KEY);
  localStorage.removeItem(ANALYSIS_KEY);
  localStorage.removeItem(ANALYSIS_BY_PERIOD_KEY);
}

export function createJsonBackupPayload(readings: GlucoseReading[], settings: UserSettings): string {
  return JSON.stringify(
    {
      app: 'GlucoSakhi',
      version: '1.0.0',
      exported_at: new Date().toISOString(),
      settings,
      readings,
    },
    null,
    2
  );
}

export function parseJsonBackupPayload(jsonText: string): {
  readings: GlucoseReading[];
  settings?: Partial<UserSettings>;
} {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.readings)) {
    throw new Error('Invalid GlucoSakhi JSON backup file.');
  }
  const cleanReadings = parsed.readings
    .map(validateAndSanitizeReading)
    .filter((r: GlucoseReading | null): r is GlucoseReading => r !== null)
    .sort((a: GlucoseReading, b: GlucoseReading) => b.timestamp - a.timestamp);

  return {
    readings: cleanReadings,
    settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : undefined,
  };
}
