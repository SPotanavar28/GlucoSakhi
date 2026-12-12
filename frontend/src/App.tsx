import { useCallback, useEffect, useState } from 'react';
import {
  AnalysisEnvelope,
  GlucoseReading,
  MatlabHealthStatus,
  MatlabUnavailableInfo,
  PageId,
  PeriodDays,
  UserSettings,
} from './types/glucosakhi';
import { TRANSLATIONS } from './i18n/translations';
import {
  DEFAULT_SETTINGS,
  clearAllLocalData,
  loadCachedAnalysesByPeriod,
  loadReadingsFromStorage,
  loadSettingsFromStorage,
  saveCachedAnalysesByPeriod,
  saveReadingsToStorage,
  saveSettingsToStorage,
} from './services/storage';
import { exportReadingsToCsv } from './services/csv';
import {
  MatlabAnalysisError,
  fetchBackendHealth,
  fetchSyntheticSampleReadings,
  importMatlabBatchResult,
  runMatlabAnalysis,
  syncReadingCreate,
  syncReadingDelete,
  syncReadingUpdate,
} from './services/api';
import { Layout } from './components/Layout';
import { SplashScreen } from './components/SplashScreen';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { AddReadingPage } from './pages/AddReadingPage';
import { MyReadingsPage } from './pages/MyReadingsPage';
import { MyAnalysisPage } from './pages/MyAnalysisPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [settings, setSettings] = useState<UserSettings>(() => loadSettingsFromStorage());
  const [readingsState, setReadingsState] = useState(() => loadReadingsFromStorage());
  const [readings, setReadings] = useState<GlucoseReading[]>(readingsState.readings);
  const [currentPage, setCurrentPage] = useState<PageId>(() =>
    loadSettingsFromStorage().onboarded ? 'dashboard' : 'welcome'
  );
  const [editingReading, setEditingReading] = useState<GlucoseReading | null>(null);
  const [periodDays, setPeriodDays] = useState<PeriodDays>(30);

  const [analysisByPeriod, setAnalysisByPeriod] = useState<
    Partial<Record<PeriodDays, AnalysisEnvelope>>
  >(() => loadCachedAnalysesByPeriod());
  const [matlabError, setMatlabError] = useState<MatlabUnavailableInfo | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [healthStatus, setHealthStatus] = useState<MatlabHealthStatus | undefined>(undefined);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string>(
    readingsState.recoveredFromCorruption
      ? 'Recovered readings from local backup after detecting damaged storage data.'
      : ''
  );

  const t = TRANSLATIONS[settings.language];
  const activeAnalysis = analysisByPeriod[periodDays] ?? null;

  const updateSettings = useCallback((next: UserSettings) => {
    setSettings(next);
    saveSettingsToStorage(next);
  }, []);

  const clearAnalyses = useCallback(() => {
    setAnalysisByPeriod({});
    saveCachedAnalysesByPeriod({});
    setImportError(null);
  }, []);

  const executeMatlab = useCallback(
    async (targetReadings: GlucoseReading[], targetPeriod: PeriodDays, activeSettings: UserSettings) => {
      if (targetReadings.length === 0) {
        clearAnalyses();
        setMatlabError(null);
        return;
      }

      setLoadingAnalysis(true);
      try {
        const env = await runMatlabAnalysis({
          readings: targetReadings,
          periodDays: targetPeriod,
          lowTargetMgdl: activeSettings.targetLowMgdl,
          highTargetMgdl: activeSettings.targetHighMgdl,
          unit: activeSettings.unit,
          stableThreshold: activeSettings.stableThresholdMgdlPerDay,
          includePlot: false,
        });
        setAnalysisByPeriod((prev) => {
          const next = { ...prev, [targetPeriod]: env };
          saveCachedAnalysesByPeriod(next);
          return next;
        });
        setMatlabError(null);
        setImportError(null);
      } catch (err) {
        if (err instanceof MatlabAnalysisError) {
          setMatlabError(err.info);
        } else {
          setMatlabError({
            code: 'MATLAB_UNAVAILABLE',
            message: err instanceof Error ? err.message : 'MATLAB analysis failed.',
          });
        }
      } finally {
        setLoadingAnalysis(false);
      }
    },
    [clearAnalyses]
  );

  useEffect(() => {
    void fetchBackendHealth().then((h) => {
      if (h.matlab) setHealthStatus(h.matlab);
    });
  }, []);

  const handleRunAnalysis = useCallback(async () => {
    if (readings.length === 0) {
      clearAnalyses();
      setMatlabError(null);
      return;
    }
    await executeMatlab(readings, periodDays, settings);
  }, [clearAnalyses, executeMatlab, periodDays, readings, settings]);

  useEffect(() => {
    // Automatically run backend mathematical analysis on mount and whenever period, unit, or targets change
    if (readings.length > 0 && activeAnalysis?.execution_mode !== 'matlab_batch_import') {
      void executeMatlab(readings, periodDays, settings);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodDays, settings.unit, settings.targetLowMgdl, settings.targetHighMgdl]);

  const handleSaveReading = (record: GlucoseReading, isEdit: boolean) => {
    const next = isEdit
      ? readings.map((r) => (r.id === record.id ? record : r))
      : [record, ...readings.filter((r) => r.id !== record.id)];
    const sorted = [...next].sort((a, b) => b.timestamp - a.timestamp);
    setReadings(sorted);
    saveReadingsToStorage(sorted);
    setEditingReading(null);
    clearAnalyses();

    if (isEdit) {
      void syncReadingUpdate(record);
    } else {
      void syncReadingCreate(record);
    }

    void executeMatlab(sorted, periodDays, settings);
    setCurrentPage('dashboard');
  };

  const handleDeleteReading = (id: string) => {
    const next = readings.filter((r) => r.id !== id);
    setReadings(next);
    saveReadingsToStorage(next);
    clearAnalyses();
    void syncReadingDelete(id);
    void executeMatlab(next, periodDays, settings);
  };

  const handleImportCsvReadings = (imported: GlucoseReading[]) => {
    const map = new Map<string, GlucoseReading>();
    for (const r of readings) map.set(r.id, r);
    for (const r of imported) map.set(r.id, r);
    const merged = Array.from(map.values()).sort((a, b) => b.timestamp - a.timestamp);
    setReadings(merged);
    saveReadingsToStorage(merged);
    clearAnalyses();
    void executeMatlab(merged, periodDays, settings);
  };

  const handleLoadSyntheticSample = async () => {
    try {
      const sample = await fetchSyntheticSampleReadings();
      setReadings(sample);
      saveReadingsToStorage(sample);
      clearAnalyses();
      const nextSettings: UserSettings = {
        ...settings,
        targetLowMgdl: settings.targetLowMgdl ?? 70,
        targetHighMgdl: settings.targetHighMgdl ?? 180,
      };
      updateSettings(nextSettings);
      setBannerMessage(
        'Loaded 23 synthetic demonstration readings (not real patient data). Demo target 70–180 mg/dL applied if unconfigured.'
      );
      void executeMatlab(sample, periodDays, nextSettings);
    } catch {
      setBannerMessage('Backend offline: could not fetch data/sample_readings.csv from FastAPI.');
    }
  };

  const handleExportCsvForMatlab = () => {
    if (readings.length === 0) {
      setImportError('No readings available to export. Add at least one reading first.');
      return;
    }
    setImportError(null);
    const csv = exportReadingsToCsv(readings);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'glucosakhi_readings.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBatchJson = async (file: File) => {
    setImportError(null);
    let parsed: Record<string, unknown>;
    try {
      const text = await file.text();
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      const msg = `Invalid JSON file '${file.name}': could not parse JSON syntax.`;
      setImportError(msg);
      return;
    }

    try {
      const env = await importMatlabBatchResult(parsed, file.name, periodDays);
      setAnalysisByPeriod((prev) => {
        const next = { ...prev, [periodDays]: env };
        saveCachedAnalysesByPeriod(next);
        return next;
      });
      setMatlabError(null);
      setImportError(null);
      setBannerMessage(
        `MATLAB Results Imported Successfully from '${file.name}' (${periodDays}-day period).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not import MATLAB batch JSON file.';
      setImportError(msg);
    }
  };

  const handleRestoreBackup = (
    restoredReadings: GlucoseReading[],
    restoredSettings?: Partial<UserSettings>
  ) => {
    setReadings(restoredReadings);
    saveReadingsToStorage(restoredReadings);
    const mergedSettings = restoredSettings
      ? { ...settings, ...restoredSettings, onboarded: true }
      : settings;
    updateSettings(mergedSettings);
    clearAnalyses();
    void executeMatlab(restoredReadings, periodDays, mergedSettings);
  };

  const handleDeleteAllData = () => {
    clearAllLocalData();
    setReadings([]);
    setReadingsState({ readings: [], recoveredFromCorruption: false });
    setSettings(DEFAULT_SETTINGS);
    setAnalysisByPeriod({});
    setMatlabError(null);
    setImportError(null);
    setCurrentPage('welcome');
  };

  return (
    <>
      <SplashScreen />
      {currentPage === 'welcome' ? (
        <OnboardingPage
          settings={settings}
          t={t}
          onUpdateSettings={updateSettings}
          onComplete={() => {
            setCurrentPage('dashboard');
            if (readings.length > 0) {
              void executeMatlab(readings, periodDays, settings);
            }
          }}
        />
      ) : (
        <Layout
      currentPage={currentPage}
      onNavigate={(page) => {
        if (page !== 'add') setEditingReading(null);
        setCurrentPage(page);
      }}
      language={settings.language}
      onToggleLanguage={() =>
        updateSettings({ ...settings, language: settings.language === 'en' ? 'kn' : 'en' })
      }
      mode={settings.mode}
      onToggleMode={() =>
        updateSettings({ ...settings, mode: settings.mode === 'simple' ? 'detailed' : 'simple' })
      }
      textSize={settings.textSize}
      t={t}
    >
      {bannerMessage && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] px-4 py-3 text-xs font-medium text-[#0F766E]">
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage('')}
            className="font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {currentPage === 'dashboard' && (
        <DashboardPage
          readings={readings}
          settings={settings}
          t={t}
          periodDays={periodDays}
          analysis={activeAnalysis}
          matlabError={matlabError}
          importError={importError}
          healthStatus={healthStatus}
          loadingAnalysis={loadingAnalysis}
          onNavigate={(page) => {
            if (page === 'add') setEditingReading(null);
            setCurrentPage(page);
          }}
          onRunMatlab={() => void handleRunAnalysis()}
          onExportCsvForMatlab={handleExportCsvForMatlab}
          onImportBatchJson={(file) => void handleImportBatchJson(file)}
          onLoadSyntheticSample={() => void handleLoadSyntheticSample()}
        />
      )}

      {currentPage === 'add' && (
        <AddReadingPage
          settings={settings}
          t={t}
          editingReading={editingReading}
          onSave={handleSaveReading}
          onCancel={() => {
            setEditingReading(null);
            setCurrentPage('dashboard');
          }}
        />
      )}

      {currentPage === 'readings' && (
        <MyReadingsPage
          readings={readings}
          settings={settings}
          t={t}
          onEdit={(r) => {
            setEditingReading(r);
            setCurrentPage('add');
          }}
          onDelete={handleDeleteReading}
          onImportCsvReadings={handleImportCsvReadings}
        />
      )}

      {currentPage === 'analysis' && (
        <MyAnalysisPage
          readings={readings}
          settings={settings}
          t={t}
          periodDays={periodDays}
          readingsCount={readings.length}
          onChangePeriod={(p) => {
            setPeriodDays(p);
            setImportError(null);
          }}
          analysis={activeAnalysis}
          matlabError={matlabError}
          importError={importError}
          healthStatus={healthStatus}
          loading={loadingAnalysis}
          onRunMatlab={() => void handleRunAnalysis()}
          onExportCsvForMatlab={handleExportCsvForMatlab}
          onImportBatchJson={(file) => void handleImportBatchJson(file)}
        />
      )}

      {currentPage === 'reports' && (
        <ReportsPage
          readings={readings}
          settings={settings}
          t={t}
          periodDays={periodDays}
          onChangePeriod={(p) => {
            setPeriodDays(p);
            setImportError(null);
          }}
          analysis={activeAnalysis}
          matlabError={matlabError}
          importError={importError}
          healthStatus={healthStatus}
          loading={loadingAnalysis}
          onRunMatlab={() => void handleRunAnalysis()}
          onExportCsvForMatlab={handleExportCsvForMatlab}
          onImportBatchJson={(file) => void handleImportBatchJson(file)}
        />
      )}

      {currentPage === 'settings' && (
        <SettingsPage
          settings={settings}
          readings={readings}
          t={t}
          onUpdateSettings={updateSettings}
          onRestoreBackup={handleRestoreBackup}
          onDeleteAllData={handleDeleteAllData}
        />
      )}
        </Layout>
      )}
    </>
  );
}

export default App;
