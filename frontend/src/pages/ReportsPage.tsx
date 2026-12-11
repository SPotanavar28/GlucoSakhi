import React from 'react';
import { Download, FileSpreadsheet, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  AnalysisEnvelope,
  GlucoseReading,
  MatlabHealthStatus,
  MatlabUnavailableInfo,
  PeriodDays,
  UserSettings,
} from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { formatAnalysisNumber, formatGlucoseValue } from '../services/storage';
import { exportReadingsToCsv } from '../services/csv';
import { downloadMatlabPdfReport } from '../services/pdfReport';
import { MatlabStatusBanner } from '../components/MatlabStatusBanner';
import { BloodSugarTrendChart } from '../charts/BloodSugarTrendChart';
import { TargetRangeDonutChart } from '../charts/TargetRangeDonutChart';
import { MealContextComparison } from '../charts/MealContextComparison';

interface ReportsPageProps {
  readings: GlucoseReading[];
  settings: UserSettings;
  t: Translations;
  periodDays: PeriodDays;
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

export const ReportsPage: React.FC<ReportsPageProps> = ({
  readings,
  settings,
  t,
  periodDays,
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

  const handleDownloadCsv = () => {
    const csv = exportReadingsToCsv(readings);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `glucosakhi_readings_${periodDays}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    if (!res) return;
    downloadMatlabPdfReport(res, settings, periodDays, readings.length);
  };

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
          <h1 className="text-2xl font-bold text-[#292536] sm:text-3xl">{t.reportsPage.title}</h1>
          <p className="mt-1 text-sm text-[#817C89]">{t.reportsPage.subtitle}</p>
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
            disabled={loading || readings.length === 0}
            className="gs-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.analysisPage.reRunMatlab}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={readings.length === 0}
            className="gs-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{t.reportsPage.downloadCsv}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!res}
            className="gs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{t.reportsPage.downloadPdf}</span>
          </button>
        </div>
      </div>

      {/* Period & Unit Metadata Strip */}
      <div className="gs-card flex flex-wrap items-center gap-6 bg-[#F4F0FA]/60 px-5 py-3.5 text-sm">
        <div>
          <span className="text-[#817C89]">{t.reportsPage.selectedPeriod}: </span>
          <strong className="text-[#292536]">
            {periodDays} {t.analysisPage.daysLabel}
          </strong>
        </div>
        <div>
          <span className="text-[#817C89]">{t.reportsPage.selectedUnit}: </span>
          <strong className="text-[#292536]">{unit}</strong>
        </div>
        <div>
          <span className="text-[#817C89]">Total Stored Readings: </span>
          <strong className="text-[#292536]">{readings.length}</strong>
        </div>
      </div>

      <MatlabStatusBanner
        language={settings.language}
        settings={settings}
        periodDays={periodDays}
        readingsCount={readings.length}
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
        <div className="space-y-6">
          <div className="gs-card p-6">
            <h2 className="text-lg font-bold text-[#292536]">
              Summary Statistics ({res.engine} Engine)
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Observations', val: String(res.descriptive_stats.count) },
                { label: 'Mean', val: `${formatAnalysisNumber(res.descriptive_stats.mean, unit)} ${unit}` },
                { label: 'Median', val: `${formatAnalysisNumber(res.descriptive_stats.median, unit)} ${unit}` },
                { label: 'Std. Dev', val: `${formatAnalysisNumber(res.descriptive_stats.std_dev, unit)} ${unit}` },
                { label: 'Minimum', val: `${formatAnalysisNumber(res.descriptive_stats.min, unit)} ${unit}` },
                { label: 'Maximum', val: `${formatAnalysisNumber(res.descriptive_stats.max, unit)} ${unit}` },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-[#FFFCF8] border border-[#E6DFF0] p-3">
                  <div className="text-xs text-[#817C89]">{item.label}</div>
                  <div className="mt-1 text-base font-bold text-[#292536]">{item.val}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl bg-[#F4F0FA]/60 p-4 text-sm text-[#292536]">
              <strong>Linear Trend Analysis:</strong> {res.linear_trend.classification} —{' '}
              {res.linear_trend.summary_message}{' '}
              {res.linear_trend.status === 'ok' &&
                res.linear_trend.slope !== null &&
                res.linear_trend.slope !== undefined && (
                  <span className="text-[#514568]">
                    (Slope: {res.linear_trend.slope.toFixed(3)} {res.linear_trend.slope_unit}, R²:{' '}
                    {res.linear_trend.r_squared !== null && res.linear_trend.r_squared !== undefined
                      ? res.linear_trend.r_squared.toFixed(3)
                      : '—'}
                    )
                  </span>
                )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="gs-card p-6">
              <h3 className="mb-3 text-base font-bold text-[#292536]">Glucose Trend</h3>
              <BloodSugarTrendChart
                series={res.series}
                lowTarget={targetLowDisplay}
                highTarget={targetHighDisplay}
                unit={unit}
                language={settings.language}
                compact
              />
            </div>
            <div className="gs-card p-6">
              <h3 className="mb-3 text-base font-bold text-[#292536]">Target Range Distribution</h3>
              <TargetRangeDonutChart tir={res.time_in_range} language={settings.language} />
            </div>
          </div>

          <div className="gs-card p-6">
            <h3 className="mb-3 text-base font-bold text-[#292536]">Meal-Context Summary</h3>
            <MealContextComparison
              contextSummary={res.context_summary}
              unit={unit}
              language={settings.language}
            />
          </div>
        </div>
      )}

      {/* Mandatory Medical Disclaimer & Academic Reference */}
      <div className="space-y-2">
        <div className="flex items-start gap-3 rounded-2xl border border-[#DCD0EA] bg-[#F4F0FA]/80 p-4 text-xs leading-relaxed text-[#514568]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{t.reportsPage.disclaimer}</p>
        </div>
        <p className="px-1 text-[11px] text-[#817C89]">
          Academic Reference: Equivalent MATLAB modules (<code>matlab/run_analysis_pipeline.m</code> and{' '}
          <code>matlab/test_matlab_suite.m</code>) are preserved in the project for MATLAB Engine execution or academic demonstration.
        </p>
      </div>
    </div>
  );
};
