import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Database,
  PlusCircle,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AnalysisEnvelope,
  GlucoseReading,
  MatlabHealthStatus,
  MatlabUnavailableInfo,
  PageId,
  PeriodDays,
  UserSettings,
} from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { formatAnalysisNumber, formatGlucoseValue } from '../services/storage';
import { buildReadingExplanationText, speakText, stopSpeaking } from '../accessibility/speech';
import { StatusBadge, getTargetStatusForValue } from '../components/StatusBadge';
import { MatlabStatusBanner } from '../components/MatlabStatusBanner';
import { BloodSugarTrendChart } from '../charts/BloodSugarTrendChart';

interface DashboardPageProps {
  readings: GlucoseReading[];
  settings: UserSettings;
  t: Translations;
  periodDays: PeriodDays;
  analysis: AnalysisEnvelope | null;
  matlabError: MatlabUnavailableInfo | null;
  importError: string | null;
  healthStatus?: MatlabHealthStatus;
  loadingAnalysis: boolean;
  onNavigate: (page: PageId) => void;
  onRunMatlab: () => void;
  onExportCsvForMatlab: () => void;
  onImportBatchJson: (file: File) => void;
  onLoadSyntheticSample: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  readings,
  settings,
  t,
  periodDays,
  analysis,
  matlabError,
  importError,
  healthStatus,
  loadingAnalysis,
  onNavigate,
  onRunMatlab,
  onExportCsvForMatlab,
  onImportBatchJson,
  onLoadSyntheticSample,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');

  const latestReading = readings[0] ?? null;
  const latestStatus = getTargetStatusForValue(
    latestReading?.glucose_mgdl,
    settings.targetLowMgdl,
    settings.targetHighMgdl
  );

  const matlabResult = analysis?.result ?? null;
  const stats = matlabResult?.descriptive_stats;
  const tir = matlabResult?.time_in_range;
  const trend = matlabResult?.linear_trend;

  const patternMessage = trend
    ? t.trends[trend.classification] || trend.summary_message
    : null;

  const handleListen = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (!latestReading) return;

    const valDisplay = formatGlucoseValue(latestReading.glucose_mgdl, settings.unit);
    const lowDisplay =
      settings.targetLowMgdl !== null
        ? formatGlucoseValue(settings.targetLowMgdl, settings.unit)
        : undefined;
    const highDisplay =
      settings.targetHighMgdl !== null
        ? formatGlucoseValue(settings.targetHighMgdl, settings.unit)
        : undefined;

    const message = buildReadingExplanationText({
      language: settings.language,
      valueDisplay: valDisplay,
      unit: settings.unit,
      status: latestStatus,
      lowDisplay,
      highDisplay,
      trendClassification: trend?.classification,
    });

    setSpeaking(true);
    const res = speakText(message, settings.language, settings.voiceRate, () => {
      setSpeaking(false);
    });
    if (!res.started && res.reason) {
      setSpeaking(false);
      setVoiceNote(res.reason);
    } else if (res.reason) {
      setVoiceNote(res.reason);
    } else {
      setVoiceNote('');
    }
  };

  // Empty state when no readings exist yet
  if (readings.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-[#292536] sm:text-3xl">{t.dashboard.title}</h1>
        </div>

        <div className="gs-card p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F0FA] text-[#514568]">
            <PlusCircle className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-[#292536]">{t.dashboard.noReadingsYet}</h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('add')}
              className="gs-btn-primary inline-flex items-center gap-2 px-6 py-3.5 text-base"
            >
              <PlusCircle className="h-5 w-5" />
              <span>{t.dashboard.addReading}</span>
            </button>
            <button
              type="button"
              onClick={onLoadSyntheticSample}
              className="gs-btn-secondary inline-flex items-center gap-2 px-5 py-3.5 text-sm"
            >
              <Database className="h-4 w-4" />
              <span>{t.dashboard.loadSampleDemo}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // SIMPLE MODE DASHBOARD
  if (settings.mode === 'simple') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#292536] sm:text-3xl">
              {settings.displayName
                ? `${settings.language === 'kn' ? 'ನಮಸ್ಕಾರ' : 'Hello'}, ${settings.displayName}`
                : t.dashboard.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('add')}
            className="gs-btn-primary inline-flex items-center gap-2.5 px-6 py-4 text-lg shadow-soft"
          >
            <PlusCircle className="h-6 w-6" />
            <span>{t.dashboard.addReading}</span>
          </button>
        </div>

        {/* Hero Latest Reading Card */}
        {latestReading && (
          <div className="gs-card border-[#DCD0EA] bg-white p-6 sm:p-9">
            <div className="text-sm font-bold uppercase tracking-wider text-[#817C89]">
              {t.dashboard.latestReading}
            </div>

            <div className="mt-4 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="text-6xl font-bold tracking-tight text-[#292536] sm:text-7xl">
                    {formatGlucoseValue(latestReading.glucose_mgdl, settings.unit)}
                  </span>
                  <span className="text-2xl font-semibold text-[#514568]">{settings.unit}</span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-base text-[#817C89]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#514568]" />
                    {latestReading.date}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#514568]" />
                    {latestReading.time}
                  </span>
                  <span className="rounded-full bg-[#F4F0FA] px-3 py-1 text-sm font-semibold text-[#514568]">
                    {t.contexts[latestReading.context]}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-start gap-4 md:items-end">
                <StatusBadge status={latestStatus} label={t.status[latestStatus]} size="lg" />

                {settings.voiceEnabled && (
                  <button
                    type="button"
                    onClick={handleListen}
                    className={`inline-flex items-center gap-3 rounded-2xl px-6 py-4 text-lg font-bold transition ${
                      speaking
                        ? 'bg-[#F2DCE2] text-[#292536] border border-[#DCD0EA]'
                        : 'bg-[#514568] text-white hover:bg-[#433858]'
                    }`}
                  >
                    {speaking ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
                    <span>{speaking ? t.dashboard.stopListenBtn : t.dashboard.listenBtn}</span>
                  </button>
                )}
              </div>
            </div>

            {voiceNote && (
              <p className="mt-3 text-xs text-[#817C89]">{voiceNote}</p>
            )}
          </div>
        )}

        {/* Simple Pattern Summary (strictly from MATLAB) */}
        {patternMessage ? (
          <div className="gs-card flex items-center gap-4 bg-[#F4F0FA]/70 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#514568]">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-[#817C89]">
                {t.dashboard.patternSummary}
              </div>
              <p className="mt-0.5 text-lg font-semibold text-[#292536]">{patternMessage}</p>
            </div>
          </div>
        ) : (
          <MatlabStatusBanner
            language={settings.language}
            settings={settings}
            periodDays={periodDays}
            readingsCount={readings.length}
            analysis={analysis}
            matlabError={matlabError}
            importError={importError}
            healthStatus={healthStatus}
            loading={loadingAnalysis}
            onRunLiveMatlab={onRunMatlab}
            onExportCsvForMatlab={onExportCsvForMatlab}
            onImportBatchJson={onImportBatchJson}
            compact
          />
        )}

        {/* Simple Recent History Cards */}
        <div className="gs-card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#292536]">{t.nav.readings}</h2>
            <button
              type="button"
              onClick={() => onNavigate('readings')}
              className="text-sm font-semibold text-[#514568] underline underline-offset-2"
            >
              {settings.language === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ' : 'View all'}
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {readings.slice(0, 4).map((r) => {
              const st = getTargetStatusForValue(
                r.glucose_mgdl,
                settings.targetLowMgdl,
                settings.targetHighMgdl
              );
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-2xl border border-[#E6DFF0] bg-[#FFFCF8] p-4"
                >
                  <div>
                    <div className="text-2xl font-bold text-[#292536]">
                      {formatGlucoseValue(r.glucose_mgdl, settings.unit)}{' '}
                      <span className="text-sm font-medium text-[#817C89]">{settings.unit}</span>
                    </div>
                    <div className="mt-1 text-sm text-[#817C89]">
                      {r.date} · {r.time}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#514568]">
                      {t.contexts[r.context]}
                    </div>
                  </div>
                  <StatusBadge status={st} label={st === 'within' ? 'OK' : st === 'above' ? 'High' : st === 'below' ? 'Low' : '—'} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // DETAILED MODE DASHBOARD
  const targetLowDisplay =
    matlabResult?.time_in_range?.low_target ??
    (settings.targetLowMgdl !== null
      ? Number(formatGlucoseValue(settings.targetLowMgdl, settings.unit))
      : null);
  const targetHighDisplay =
    matlabResult?.time_in_range?.high_target ??
    (settings.targetHighMgdl !== null
      ? Number(formatGlucoseValue(settings.targetHighMgdl, settings.unit))
      : null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#292536] sm:text-3xl">{t.dashboard.title}</h1>
          {settings.displayName && (
            <p className="mt-0.5 text-sm text-[#817C89]">
              {settings.displayName} · {settings.unit}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('add')}
          className="gs-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm"
        >
          <PlusCircle className="h-4 w-4" />
          <span>{t.dashboard.addReading}</span>
        </button>
      </div>

      {/* Honest MATLAB Online / Engine Status Banner */}
      <MatlabStatusBanner
        language={settings.language}
        settings={settings}
        periodDays={periodDays}
        readingsCount={readings.length}
        analysis={analysis}
        matlabError={matlabError}
        importError={importError}
        healthStatus={healthStatus}
        loading={loadingAnalysis}
        onRunLiveMatlab={onRunMatlab}
        onExportCsvForMatlab={onExportCsvForMatlab}
        onImportBatchJson={onImportBatchJson}
      />

      {/* Latest Reading + MATLAB Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="gs-card border-[#DCD0EA] p-5 sm:col-span-2 lg:col-span-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#817C89]">
            {t.dashboard.latestReading}
          </div>
          {latestReading ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-bold text-[#292536]">
                  {formatGlucoseValue(latestReading.glucose_mgdl, settings.unit)}
                </span>
                <span className="text-sm font-semibold text-[#514568]">{settings.unit}</span>
              </div>
              <div className="mt-2 text-xs text-[#817C89]">
                {latestReading.date} at {latestReading.time} · {t.contexts[latestReading.context]}
              </div>
              <div className="mt-3">
                <StatusBadge status={latestStatus} label={t.status[latestStatus]} />
              </div>
            </>
          ) : null}
        </div>

        {/* Backend-computed summary metrics */}
        <div className="gs-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#817C89]">
            {t.dashboard.averageGlucose} ({matlabResult?.engine || 'Python'})
          </div>
          <div className="mt-2 text-3xl font-bold text-[#292536]">
            {stats ? `${formatAnalysisNumber(stats.mean, settings.unit)} ${settings.unit}` : '—'}
          </div>
          <p className="mt-2 text-xs text-[#817C89]">
            {stats
              ? `${t.dashboard.highestReading}: ${formatAnalysisNumber(stats.max, settings.unit)} · ${t.dashboard.lowestReading}: ${formatAnalysisNumber(stats.min, settings.unit)}`
              : loadingAnalysis
                ? 'Calculating analysis...'
                : 'Awaiting analysis'}
          </p>
        </div>

        <div className="gs-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#817C89]">
            {t.dashboard.inTargetPct} ({matlabResult?.engine || 'Python'})
          </div>
          <div className="mt-2 text-3xl font-bold text-[#292536]">
            {tir && tir.status === 'ok' && tir.within_pct !== null
              ? `${tir.within_pct.toFixed(1)}%`
              : '—'}
          </div>
          <p className="mt-2 text-xs text-[#817C89]">
            {t.dashboard.totalReadings}: {stats ? stats.count : readings.length}
          </p>
        </div>
      </div>

      {/* MATLAB Pattern Summary & Trend Chart */}
      {matlabResult && (
        <div className="gs-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#292536]">{t.dashboard.weeklyTrend}</h2>
              {patternMessage && (
                <p className="mt-0.5 text-sm font-medium text-[#514568]">{patternMessage}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="gs-btn-secondary px-3.5 py-2 text-xs"
            >
              {t.nav.analysis}
            </button>
          </div>
          <BloodSugarTrendChart
            series={matlabResult.series}
            lowTarget={targetLowDisplay}
            highTarget={targetHighDisplay}
            unit={matlabResult.unit}
            language={settings.language}
            compact
          />
        </div>
      )}
    </div>
  );
};
