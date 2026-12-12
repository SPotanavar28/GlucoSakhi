import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Cpu } from 'lucide-react';
import {
  AnalysisEnvelope,
  GlucoseReading,
  MatlabHealthStatus,
  MatlabUnavailableInfo,
  PeriodDays,
  UserSettings,
} from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { MGDL_PER_MMOLL, formatAnalysisNumber, formatGlucoseValue } from '../services/storage';
import { MatlabStatusBanner } from '../components/MatlabStatusBanner';
import { InfoTooltip } from '../components/InfoTooltip';
import { BloodSugarTrendChart } from '../charts/BloodSugarTrendChart';
import { TargetRangeDonutChart } from '../charts/TargetRangeDonutChart';
import { MealContextComparison } from '../charts/MealContextComparison';
import { WeeklySummaryBarChart } from '../charts/WeeklySummaryBarChart';

interface MyAnalysisPageProps {
  readings?: GlucoseReading[];
  settings: UserSettings;
  t: Translations;
  periodDays: PeriodDays;
  readingsCount: number;
  onChangePeriod: (days: PeriodDays) => void;
  analysis: AnalysisEnvelope | null;
  matlabError: MatlabUnavailableInfo | null;
  importError: string | null;
  healthStatus?: MatlabHealthStatus;
  loading: boolean;
  onRunMatlab: () => void;
  onExportCsvForMatlab: () => void;
  onImportBatchJson: (file: File) => void;
}

const PERIOD_OPTIONS: PeriodDays[] = [7, 14, 30, 90];

export const MyAnalysisPage: React.FC<MyAnalysisPageProps> = ({
  readings = [],
  settings,
  t,
  periodDays,
  readingsCount,
  onChangePeriod,
  analysis,
  matlabError,
  importError,
  healthStatus,
  loading,
  onRunMatlab,
  onExportCsvForMatlab,
  onImportBatchJson,
}) => {
  const [showMathDrawer, setShowMathDrawer] = useState(false);

  const res = analysis?.result ?? null;
  const unit = res?.unit || settings.unit;

  const notesById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of readings) {
      if (r.notes) map[r.id] = r.notes;
    }
    return map;
  }, [readings]);

  const targetLowDisplay =
    res?.time_in_range?.low_target ??
    (settings.targetLowMgdl !== null
      ? Number(formatGlucoseValue(settings.targetLowMgdl, unit))
      : null);
  const targetHighDisplay =
    res?.time_in_range?.high_target ??
    (settings.targetHighMgdl !== null
      ? Number(formatGlucoseValue(settings.targetHighMgdl, unit))
      : null);

  const meanVal = res?.descriptive_stats?.mean ?? null;
  const stdVal = res?.descriptive_stats?.std_dev ?? null;
  const meanMgdl =
    meanVal !== null ? (unit === 'mmol/L' ? meanVal * MGDL_PER_MMOLL : meanVal) : null;
  const ea1cPct = meanMgdl !== null ? (meanMgdl + 46.7) / 28.7 : null;
  const cvPct =
    meanVal !== null && stdVal !== null && meanVal > 0 ? (stdVal / meanVal) * 100 : null;
  const cvStable = cvPct !== null && cvPct < 36;

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">{t.analysisPage.title}</h1>
          <p className="mt-1 text-sm text-[#64748B]">{t.analysisPage.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
            {PERIOD_OPTIONS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangePeriod(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition tabular-nums ${
                  periodDays === p
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {p} {t.analysisPage.daysLabel}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowMathDrawer((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] shadow-soft transition hover:bg-[#F8FAFC]"
          >
            <Cpu className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>MATLAB / Python Math</span>
            {showMathDrawer ? (
              <ChevronUp className="h-3.5 w-3.5 text-[#64748B]" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Dark-Slate Methodology Drawer */}
      {showMathDrawer && (
        <div className="rounded-2xl bg-slate-900 p-5 text-slate-100 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="text-sm font-bold text-white">
              Analytical Methodology ({res?.engine || 'Python'} Engine)
            </div>
            <div className="text-xs text-slate-400 tabular-nums">
              {res
                ? `${res.engine === 'Python' ? `Python ${res.python_version || ''}` : `MATLAB ${res.matlab_version || ''}`} · ${res.window_record_count} records analyzed`
                : 'Ready'}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 text-xs leading-relaxed text-slate-300 md:grid-cols-3">
            <div className="rounded-xl bg-slate-800/70 p-3.5">
              <div className="font-semibold text-teal-300">Signal Smoothing</div>
              <p className="mt-1">
                Reading-based centered moving average (window = 3) with boundary preservation, paired with an optional 5-point Savitzky-Golay polynomial filter (coefficients [-3, 12, 17, 12, -3] / 35).
              </p>
            </div>
            <div className="rounded-xl bg-slate-800/70 p-3.5">
              <div className="font-semibold text-teal-300">Glycemic Variability (CV%)</div>
              <p className="mt-1">
                Computed using sample standard deviation (N−1 DoF): <code>CV = (SD / Mean) × 100</code>. Values below 36% indicate stable day-to-day glycemic variability.
              </p>
            </div>
            <div className="rounded-xl bg-slate-800/70 p-3.5">
              <div className="font-semibold text-teal-300">Estimated HbA1c (eA1C)</div>
              <p className="mt-1">
                Derived from the ADAG linear relationship: <code>eA1C (%) = (Mean_mg/dL + 46.7) / 28.7</code>. For informational tracking only; laboratory HbA1c remains standard.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Show error banner only when backend/MATLAB is unavailable or failed */}
      {(matlabError || importError) && (
        <MatlabStatusBanner
          language={settings.language}
          settings={settings}
          periodDays={periodDays}
          readingsCount={readingsCount}
          analysis={analysis}
          matlabError={matlabError}
          importError={importError}
          healthStatus={healthStatus}
          loading={loading}
          onRunLiveMatlab={onRunMatlab}
          onExportCsvForMatlab={onExportCsvForMatlab}
          onImportBatchJson={onImportBatchJson}
          compact
        />
      )}

      {res && (
        <>
          {/* 4 Clinical KPI Cards at Top */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="gs-card p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                <span>Mean Glucose</span>
                <InfoTooltip
                  title="Arithmetic Mean"
                  explanation="Average of all valid readings in the selected period, shown with Median and Min–Max range."
                />
              </div>
              <div className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
                {formatAnalysisNumber(res.descriptive_stats.mean, unit)}{' '}
                <span className="text-sm font-medium text-[#64748B]">{unit}</span>
              </div>
              <div className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                Median: {formatAnalysisNumber(res.descriptive_stats.median, unit)} · Range:{' '}
                {formatAnalysisNumber(res.descriptive_stats.min, unit)}–
                {formatAnalysisNumber(res.descriptive_stats.max, unit)}
              </div>
            </div>

            <div className="gs-card p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                <span>Estimated HbA1c (eA1C)</span>
                <InfoTooltip
                  title="eA1C = (Mean + 46.7) / 28.7"
                  explanation="ADAG-derived estimate based on your average glucose in this window. Not a substitute for a lab HbA1c test."
                />
              </div>
              <div className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
                {ea1cPct !== null ? `${ea1cPct.toFixed(1)}%` : '—'}
              </div>
              <div className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                Based on {res.descriptive_stats.count} readings ({periodDays}d)
              </div>
            </div>

            <div className="gs-card p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                <span>Glycemic Variability (CV%)</span>
                <InfoTooltip
                  title="CV = (SD / Mean) × 100"
                  explanation="Coefficient of variation measures glucose spread relative to the mean. Below 36% is generally considered stable."
                />
              </div>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold text-[#0F172A]">
                  {cvPct !== null ? `${cvPct.toFixed(1)}%` : '—'}
                </span>
                {cvPct !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      cvStable
                        ? 'bg-[#F0FDFA] text-[#0F766E]'
                        : 'bg-[#FFFBEB] text-[#B45309]'
                    }`}
                  >
                    {cvStable ? 'Stable (<36%)' : 'Elevated (≥36%)'}
                  </span>
                )}
              </div>
              <div className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                SD: {formatAnalysisNumber(res.descriptive_stats.std_dev, unit)} {unit}
              </div>
            </div>

            <div className="gs-card p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                <span>Linear Trend Slope</span>
                <InfoTooltip
                  title="OLS Regression Slope"
                  explanation="Descriptive rate of change in readings over elapsed days. Not a medical prediction."
                />
              </div>
              <div className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
                {res.linear_trend.slope !== null
                  ? `${res.linear_trend.slope > 0 ? '+' : ''}${res.linear_trend.slope.toFixed(2)}`
                  : '—'}{' '}
                <span className="text-xs font-medium text-[#64748B]">{unit}/day</span>
              </div>
              <div className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                {res.linear_trend.classification} · R²:{' '}
                {res.linear_trend.r_squared !== null ? res.linear_trend.r_squared.toFixed(2) : '—'}
              </div>
            </div>
          </div>

          {/* GRAPH 1: Interactive Blood Sugar Trend */}
          <div className="gs-card p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#0F172A]">
                {settings.language === 'kn' ? '೧. ರಕ್ತದ ಸಕ್ಕರೆ ಪ್ರವೃತ್ತಿ' : '1. Blood Sugar Trend'}
              </h2>
              <span className="rounded-full bg-[#F0FDFA] px-3 py-1 text-xs font-semibold text-[#0F766E]">
                {t.trends[res.linear_trend.classification] || res.linear_trend.summary_message}
              </span>
            </div>
            <BloodSugarTrendChart
              series={res.series}
              lowTarget={targetLowDisplay}
              highTarget={targetHighDisplay}
              unit={unit}
              language={settings.language}
              notesById={notesById}
            />
          </div>

          {/* Balanced 2-Column Middle Grid: Donut on left, Meal-Based Comparison on right */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="gs-card min-w-0 p-5 sm:p-6">
              <h2 className="mb-3 text-lg font-bold text-[#0F172A]">
                {settings.language === 'kn' ? '೨. ಗುರಿ ವ್ಯಾಪ್ತಿ ಹಂಚಿಕೆ' : '2. Target Range Distribution'}
              </h2>
              <TargetRangeDonutChart tir={res.time_in_range} language={settings.language} />
            </div>

            <div className="gs-card min-w-0 p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-bold text-[#0F172A]">
                {settings.language === 'kn' ? '೩. ಊಟದ ಆಧಾರಿತ ಹೋಲಿಕೆ' : '3. Meal-Based Comparison'}
              </h2>
              <MealContextComparison
                contextSummary={res.context_summary}
                unit={unit}
                language={settings.language}
              />
            </div>
          </div>

          {/* Daily Average Summary */}
          <div className="gs-card p-5 sm:p-6">
            <h2 className="mb-3 text-lg font-bold text-[#0F172A]">
              {settings.language === 'kn' ? '೪. ದೈನಂದಿನ ಸರಾಸರಿ ಸಾರಾಂಶ' : '4. Daily Average Summary'}
            </h2>
            <WeeklySummaryBarChart
              dailySummary={res.daily_summary}
              unit={unit}
              language={settings.language}
            />
          </div>

          {/* Optional MATLAB PNG Plot if generated by live engine */}
          {res.plot_url && (
            <div className="gs-card p-5 sm:p-6">
              <h2 className="mb-3 text-base font-bold text-[#0F172A]">
                MATLAB Figure Export (plot_glucose_timeseries.m)
              </h2>
              <img
                src={res.plot_url}
                alt="MATLAB generated blood glucose time series"
                className="w-full rounded-xl border border-[#E2E8F0]"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};
