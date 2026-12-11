import React from 'react';
import { RefreshCw } from 'lucide-react';
import {
  AnalysisEnvelope,
  MatlabHealthStatus,
  MatlabUnavailableInfo,
  PeriodDays,
  UserSettings,
} from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { formatAnalysisNumber, formatGlucoseValue } from '../services/storage';
import { MatlabStatusBanner } from '../components/MatlabStatusBanner';
import { InfoTooltip } from '../components/InfoTooltip';
import { BloodSugarTrendChart } from '../charts/BloodSugarTrendChart';
import { TargetRangeDonutChart } from '../charts/TargetRangeDonutChart';
import { WeeklySummaryBarChart } from '../charts/WeeklySummaryBarChart';
import { MealContextComparison } from '../charts/MealContextComparison';

interface MyAnalysisPageProps {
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
  const res = analysis?.result ?? null;
  const unit = res?.unit || settings.unit;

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#292536] sm:text-3xl">{t.analysisPage.title}</h1>
          <p className="mt-1 text-sm text-[#817C89]">{t.analysisPage.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#DCD0EA] bg-white p-1">
            {PERIOD_OPTIONS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangePeriod(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  periodDays === p
                    ? 'bg-[#514568] text-white'
                    : 'text-[#817C89] hover:text-[#292536]'
                }`}
              >
                {p} {t.analysisPage.daysLabel}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRunMatlab}
            disabled={loading || readingsCount === 0}
            className="gs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.analysisPage.reRunMatlab}</span>
          </button>
        </div>
      </div>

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
      />

      {res && (
        <>
          {/* Detailed MATLAB Statistical Cards */}
          {settings.mode === 'detailed' && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="gs-card p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#817C89]">
                  <span>Mean</span>
                  <InfoTooltip
                    title="Arithmetic Mean"
                    explanation="Average of all valid readings in the selected period."
                  />
                </div>
                <div className="mt-2 text-2xl font-bold text-[#292536]">
                  {formatAnalysisNumber(res.descriptive_stats.mean, unit)} {unit}
                </div>
              </div>

              <div className="gs-card p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#817C89]">
                  <span>Median</span>
                  <InfoTooltip
                    title="Median"
                    explanation="Middle value when readings are sorted, less affected by occasional spikes."
                  />
                </div>
                <div className="mt-2 text-2xl font-bold text-[#292536]">
                  {formatAnalysisNumber(res.descriptive_stats.median, unit)} {unit}
                </div>
              </div>

              <div className="gs-card p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#817C89]">
                  <span>Std. Deviation</span>
                  <InfoTooltip
                    title="Sample Standard Deviation (N-1)"
                    explanation="Measures how spread out your readings are around the mean (sample variance with N-1 degrees of freedom)."
                  />
                </div>
                <div className="mt-2 text-2xl font-bold text-[#292536]">
                  {formatAnalysisNumber(res.descriptive_stats.std_dev, unit)} {unit}
                </div>
                <div className="mt-1 text-[11px] text-[#817C89]">
                  Var (N-1): {formatAnalysisNumber(res.descriptive_stats.variance, unit)}
                </div>
              </div>

              <div className="gs-card p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#817C89]">
                  <span>Linear Slope</span>
                  <InfoTooltip
                    title="OLS Regression Slope"
                    explanation="Descriptive rate of change in readings over elapsed days. Not a medical prediction."
                  />
                </div>
                <div className="mt-2 text-2xl font-bold text-[#292536]">
                  {res.linear_trend.slope !== null
                    ? `${res.linear_trend.slope > 0 ? '+' : ''}${res.linear_trend.slope.toFixed(2)}`
                    : '—'}
                </div>
                <div className="mt-1 text-[11px] text-[#817C89]">
                  {res.linear_trend.classification} · R²:{' '}
                  {res.linear_trend.r_squared !== null ? res.linear_trend.r_squared.toFixed(2) : '—'}
                </div>
              </div>
            </div>
          )}

          {/* GRAPH 1: Blood Sugar Trend */}
          <div className="gs-card p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#292536]">
                {settings.language === 'kn' ? '೧. ರಕ್ತದ ಸಕ್ಕರೆ ಪ್ರವೃತ್ತಿ' : '1. Blood Sugar Trend'}
              </h2>
              <span className="rounded-full bg-[#F4F0FA] px-3 py-1 text-xs font-semibold text-[#514568]">
                {t.trends[res.linear_trend.classification] || res.linear_trend.summary_message}
              </span>
            </div>
            <BloodSugarTrendChart
              series={res.series}
              lowTarget={targetLowDisplay}
              highTarget={targetHighDisplay}
              unit={unit}
              language={settings.language}
            />
          </div>

          {/* GRAPH 2 & GRAPH 3 */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="gs-card p-6">
              <h2 className="mb-3 text-lg font-bold text-[#292536]">
                {settings.language === 'kn' ? '೨. ಗುರಿ ವ್ಯಾಪ್ತಿ ಹಂಚಿಕೆ' : '2. Target Range Distribution'}
              </h2>
              <TargetRangeDonutChart tir={res.time_in_range} language={settings.language} />
            </div>

            <div className="gs-card p-6">
              <h2 className="mb-3 text-lg font-bold text-[#292536]">
                {settings.language === 'kn' ? '೩. ದೈನಂದಿನ ಸರಾಸರಿ ಸಾರಾಂಶ' : '3. Weekly Summary'}
              </h2>
              <WeeklySummaryBarChart
                dailySummary={res.daily_summary}
                unit={unit}
                language={settings.language}
              />
            </div>
          </div>

          {/* GRAPH 4: Meal-Based Comparison */}
          <div className="gs-card p-6">
            <h2 className="mb-4 text-lg font-bold text-[#292536]">
              {settings.language === 'kn' ? '೪. ಊಟದ ಆಧಾರಿತ ಹೋಲಿಕೆ' : '4. Meal-Based Comparison'}
            </h2>
            <MealContextComparison
              contextSummary={res.context_summary}
              unit={unit}
              language={settings.language}
            />
          </div>

          {/* Optional MATLAB PNG Plot if generated by live engine */}
          {res.plot_url && (
            <div className="gs-card p-6">
              <h2 className="mb-3 text-base font-bold text-[#292536]">
                MATLAB Figure Export (plot_glucose_timeseries.m)
              </h2>
              <img
                src={res.plot_url}
                alt="MATLAB generated blood glucose time series"
                className="w-full rounded-xl border border-[#E6DFF0]"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};
