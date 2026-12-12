import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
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
import { StatusBadge, TargetStatus, getTargetStatusForValue } from '../components/StatusBadge';
import { MatlabStatusBanner } from '../components/MatlabStatusBanner';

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

function getStatusBarColor(status: TargetStatus): string {
  switch (status) {
    case 'within':
      return '#0F766E';
    case 'above':
      return '#D97706';
    case 'below':
      return '#DC2626';
    default:
      return '#94A3B8';
  }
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
  const stats7d = matlabResult?.multi_window_stats?.days_7 ?? stats;
  const tir = matlabResult?.time_in_range;
  const trend = matlabResult?.linear_trend;
  const ctxSummary = matlabResult?.context_summary;

  const cvPct =
    stats?.mean && stats?.std_dev && stats.mean > 0
      ? (stats.std_dev / stats.mean) * 100
      : null;

  const mealDelta =
    ctxSummary?.after_meal?.mean !== null &&
    ctxSummary?.after_meal?.mean !== undefined &&
    ctxSummary?.before_meal?.mean !== null &&
    ctxSummary?.before_meal?.mean !== undefined
      ? ctxSummary.after_meal.mean - ctxSummary.before_meal.mean
      : null;

  const patternMessage = trend
    ? t.trends[trend.classification] || trend.summary_message
    : null;

  // Build 7-day sparkline points sorted chronologically
  const sparkline = useMemo(() => {
    if (readings.length === 0) return null;
    const latestTs = readings[0].timestamp;
    const sevenDaysAgo = latestTs - 7 * 86400;
    const recent = readings
      .filter((r) => r.timestamp >= sevenDaysAgo)
      .slice()
      .sort((a, b) => a.timestamp - b.timestamp);
    const pts = recent.length >= 2 ? recent : readings.slice(0, 7).reverse();
    if (pts.length === 0) return null;

    const lowTargetMgdl = settings.targetLowMgdl ?? 70;
    const highTargetMgdl = settings.targetHighMgdl ?? 180;
    const values = pts.map((p) => p.glucose_mgdl);
    const minVal = Math.min(...values, lowTargetMgdl) - 10;
    const maxVal = Math.max(...values, highTargetMgdl) + 10;
    const span = Math.max(maxVal - minVal, 20);

    const width = 320;
    const height = 88;
    const padX = 8;
    const padY = 8;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const toY = (v: number) => padY + innerH - ((v - minVal) / span) * innerH;
    const toX = (idx: number) =>
      pts.length === 1 ? padX + innerW / 2 : padX + (idx / (pts.length - 1)) * innerW;

    const coords = pts.map((p, i) => ({
      x: toX(i),
      y: toY(p.glucose_mgdl),
      val: p.glucose_mgdl,
    }));

    const pathD = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const zoneTop = toY(highTargetMgdl);
    const zoneBottom = toY(lowTargetMgdl);

    return {
      width,
      height,
      coords,
      pathD,
      zoneTop,
      zoneHeight: Math.max(zoneBottom - zoneTop, 4),
    };
  }, [readings, settings.targetHighMgdl, settings.targetLowMgdl]);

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
      <div className="w-full space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">{t.dashboard.title}</h1>
        </div>

        <div className="gs-card p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F0FDFA] text-[#0F766E]">
            <PlusCircle className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-[#0F172A]">{t.dashboard.noReadingsYet}</h2>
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

  const recentThree = readings.slice(0, 3);

  return (
    <div className="w-full space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">
            {settings.displayName
              ? settings.mode === 'simple'
                ? `${settings.language === 'kn' ? 'ನಮಸ್ಕಾರ' : 'Hello'}, ${settings.displayName}`
                : t.dashboard.title
              : t.dashboard.title}
          </h1>
          {settings.displayName && settings.mode === 'detailed' && (
            <p className="mt-0.5 text-sm text-[#64748B]">
              {settings.displayName} · {settings.unit}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('add')}
          className="gs-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm sm:text-base shadow-soft"
        >
          <PlusCircle className="h-5 w-5" />
          <span>{t.dashboard.addReading}</span>
        </button>
      </div>

      {/* Show error/offline banner only if analysis failed */}
      {(matlabError || importError) && (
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

      {/* Asymmetric 2-Column Hero Row (7 cols / 5 cols on desktop) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Card (7 cols): Latest Reading with 4px left status indicator bar */}
        {latestReading && (
          <div className="gs-card relative flex flex-col justify-between overflow-hidden p-5 pl-7 sm:p-6 sm:pl-8 lg:col-span-7">
            <div
              className="absolute inset-y-0 left-0 w-1.5"
              style={{ backgroundColor: getStatusBarColor(latestStatus) }}
              aria-hidden="true"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                {t.dashboard.latestReading}
              </span>
              <StatusBadge
                status={latestStatus}
                label={t.status[latestStatus]}
                size={settings.mode === 'simple' ? 'lg' : 'sm'}
              />
            </div>

            <div className="mt-4 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5 tabular-nums">
                  <span className="text-5xl font-bold tracking-tight text-[#0F172A] sm:text-6xl">
                    {formatGlucoseValue(latestReading.glucose_mgdl, settings.unit)}
                  </span>
                  <span className="text-xl font-semibold text-[#0F766E]">{settings.unit}</span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[#64748B] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 shrink-0 text-[#0F766E]" />
                    {latestReading.date}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 shrink-0 text-[#0F766E]" />
                    {latestReading.time}
                  </span>
                  <span className="rounded-full bg-[#F0FDFA] px-3 py-0.5 text-xs font-semibold text-[#0F766E]">
                    {t.contexts[latestReading.context]}
                  </span>
                </div>
              </div>

              {settings.voiceEnabled && (
                <button
                  type="button"
                  onClick={handleListen}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-5 py-3 text-sm font-bold transition sm:text-base ${
                    speaking
                      ? 'border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                      : 'bg-[#0F766E] text-white hover:bg-[#115E59]'
                  }`}
                >
                  {speaking ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                  <span>{speaking ? t.dashboard.stopListenBtn : t.dashboard.listenBtn}</span>
                </button>
              )}
            </div>

            {voiceNote && <p className="mt-2.5 text-xs text-[#64748B]">{voiceNote}</p>}
          </div>
        )}

        {/* Right Card (5 cols): 7-Day Trend Snapshot */}
        <div className="gs-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#0F766E]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                {settings.language === 'kn' ? '೭ ದಿನಗಳ ಪ್ರವೃತ್ತಿ ನೋಟ' : '7-Day Trend Snapshot'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="text-xs font-semibold text-[#0F766E] hover:text-[#115E59]"
            >
              {t.nav.analysis} →
            </button>
          </div>

          {/* Compact 7-Day Sparkline SVG */}
          <div className="my-3 rounded-xl bg-[#F8FAFC] px-2 py-1.5">
            {sparkline ? (
              <svg
                viewBox={`0 0 ${sparkline.width} ${sparkline.height}`}
                className="h-20 w-full overflow-visible"
                role="img"
                aria-label="7-day glucose trend sparkline"
              >
                <rect
                  x={0}
                  y={sparkline.zoneTop}
                  width={sparkline.width}
                  height={sparkline.zoneHeight}
                  fill="#F0FDFA"
                  rx={4}
                />
                <path
                  d={sparkline.pathD}
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {sparkline.coords.map((c, i) => (
                  <circle
                    key={i}
                    cx={c.x}
                    cy={c.y}
                    r={i === sparkline.coords.length - 1 ? 4 : 2.5}
                    fill={i === sparkline.coords.length - 1 ? '#0F766E' : '#FFFFFF'}
                    stroke="#0F766E"
                    strokeWidth={1.75}
                  />
                ))}
              </svg>
            ) : (
              <div className="flex h-20 items-center justify-center text-xs text-[#64748B]">
                Add more readings to see 7-day trend
              </div>
            )}
          </div>

          {/* 3 Borderless KPI Sub-Tiles */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <div className="text-[11px] font-medium text-[#64748B]">7-Day Avg</div>
              <div className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                {stats7d?.mean !== null && stats7d?.mean !== undefined
                  ? `${formatAnalysisNumber(stats7d.mean, settings.unit)}`
                  : '—'}
                {stats7d?.mean !== null && stats7d?.mean !== undefined && (
                  <span className="ml-1 text-[11px] font-normal text-[#64748B]">{settings.unit}</span>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#F0FDFA] p-3">
              <div className="text-[11px] font-medium text-[#0F766E]">In Target %</div>
              <div className="mt-1 text-base font-bold text-[#0F766E] tabular-nums">
                {tir && tir.status === 'ok' && tir.within_pct !== null
                  ? `${tir.within_pct.toFixed(0)}%`
                  : '—'}
              </div>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <div className="text-[11px] font-medium text-[#64748B]">Stability / CV%</div>
              <div className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                {cvPct !== null ? `${cvPct.toFixed(1)}%` : '—'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Insight Banner */}
      <div className="gs-card bg-gradient-to-r from-[#F0FDFA]/80 via-white to-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1]/70 text-[#0F766E]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wide text-[#0F766E]">
                {t.dashboard.patternSummary}
              </div>
              {settings.mode === 'simple' ? (
                <p className="mt-0.5 text-sm font-semibold text-[#0F172A] sm:text-base">
                  {patternMessage ||
                    (loadingAnalysis
                      ? 'Analyzing recent glucose pattern...'
                      : 'Add readings to generate pattern summary.')}
                </p>
              ) : (
                <p className="mt-0.5 text-sm font-medium text-[#0F172A] tabular-nums">
                  {trend && trend.status === 'ok' && trend.slope !== null ? (
                    <>
                      <span className="font-semibold text-[#0F766E]">{trend.classification}</span>
                      {' · '}
                      Slope: <strong>{trend.slope > 0 ? '+' : ''}{trend.slope.toFixed(2)}</strong> {trend.slope_unit}
                      {cvPct !== null && (
                        <>
                          {' · '}
                          CV%: <strong>{cvPct.toFixed(1)}%</strong> ({cvPct < 36 ? 'Stable' : 'Variable'})
                        </>
                      )}
                      {mealDelta !== null && (
                        <>
                          {' · '}
                          Meal Δ: <strong>{mealDelta > 0 ? '+' : ''}{formatAnalysisNumber(mealDelta, settings.unit)}</strong> {settings.unit}
                        </>
                      )}
                    </>
                  ) : (
                    patternMessage || 'Awaiting sufficient data for detailed pattern analysis.'
                  )}
                </p>
              )}
            </div>
          </div>

          {/* 3 Compact Average Pills */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 tabular-nums">
            {[
              {
                label: settings.language === 'kn' ? 'ಖಾಲಿ ಹೊಟ್ಟೆ' : 'Fasting',
                val: ctxSummary?.fasting?.status === 'ok' ? ctxSummary.fasting.mean : null,
              },
              {
                label: settings.language === 'kn' ? 'ಊಟಕ್ಕೆ ಮುನ್ನ' : 'Pre-Meal',
                val: ctxSummary?.before_meal?.status === 'ok' ? ctxSummary.before_meal.mean : null,
              },
              {
                label: settings.language === 'kn' ? 'ಊಟದ ನಂತರ' : 'Post-Meal',
                val: ctxSummary?.after_meal?.status === 'ok' ? ctxSummary.after_meal.mean : null,
              },
            ].map((pill) => (
              <div
                key={pill.label}
                className="rounded-xl bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#64748B]"
              >
                <span>{pill.label}: </span>
                <strong className="text-[#0F172A]">
                  {pill.val !== null && pill.val !== undefined
                    ? `${formatAnalysisNumber(pill.val, settings.unit)} ${settings.unit}`
                    : '—'}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Recent Readings Section (3 most recent readings) */}
      <div className="gs-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#0F172A] sm:text-xl">{t.nav.readings}</h2>
          <button
            type="button"
            onClick={() => onNavigate('readings')}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F766E] hover:text-[#115E59] tabular-nums"
          >
            <span>
              {settings.language === 'kn'
                ? `ಎಲ್ಲವನ್ನೂ ನೋಡಿ (${readings.length})`
                : `View all (${readings.length})`}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {recentThree.map((r) => {
            const st = getTargetStatusForValue(
              r.glucose_mgdl,
              settings.targetLowMgdl,
              settings.targetHighMgdl
            );
            return (
              <div
                key={r.id}
                className="relative flex h-full items-center justify-between gap-3 overflow-hidden rounded-2xl bg-[#F8FAFC] p-4 pl-5"
              >
                <div
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: getStatusBarColor(st) }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-2xl font-bold text-[#0F172A] tabular-nums">
                    {formatGlucoseValue(r.glucose_mgdl, settings.unit)}{' '}
                    <span className="text-sm font-medium text-[#64748B]">{settings.unit}</span>
                  </div>
                  <div className="mt-1 truncate text-xs text-[#64748B] tabular-nums">
                    {r.date} · {r.time}
                  </div>
                  <div className="mt-1 truncate text-xs font-semibold text-[#0F766E]">
                    {t.contexts[r.context]}
                  </div>
                </div>
                <div className="shrink-0">
                  <StatusBadge
                    status={st}
                    label={st === 'within' ? 'OK' : st === 'above' ? 'High' : st === 'below' ? 'Low' : '—'}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
