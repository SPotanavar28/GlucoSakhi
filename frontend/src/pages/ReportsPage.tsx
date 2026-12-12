import React, { useMemo } from 'react';
import { FileSpreadsheet, Printer, ShieldAlert } from 'lucide-react';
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
import { exportReadingsToCsv } from '../services/csv';
import { MatlabStatusBanner } from '../components/MatlabStatusBanner';
import { StatusBadge, getTargetStatusForValue } from '../components/StatusBadge';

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

  const handlePrintPdf = () => {
    window.print();
  };

  const periodReadings = useMemo(() => {
    if (readings.length === 0) return [];
    const latestTs = readings[0].timestamp;
    const cutoff = latestTs - periodDays * 86400;
    return readings.filter((r) => r.timestamp >= cutoff);
  }, [periodDays, readings]);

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

  const clinicalNotes = useMemo(() => {
    if (!res) return [];
    const notes: string[] = [];

    if (res.time_in_range.status === 'ok' && res.time_in_range.within_pct !== null) {
      notes.push(
        `Target Range Adherence: ${res.time_in_range.within_pct.toFixed(1)}% of recorded readings (${res.time_in_range.within_count} of ${res.time_in_range.total_observations}) fell within ${targetLowDisplay}–${targetHighDisplay} ${unit}. Above target: ${res.time_in_range.above_count}; Below target: ${res.time_in_range.below_count}.`
      );
    }

    if (res.linear_trend.status === 'ok' && res.linear_trend.slope !== null) {
      notes.push(
        `Overall Trajectory: ${res.linear_trend.classification} (${res.linear_trend.slope > 0 ? '+' : ''}${res.linear_trend.slope.toFixed(2)} ${res.linear_trend.slope_unit}, R² = ${res.linear_trend.r_squared?.toFixed(2) ?? '—'}). ${res.linear_trend.summary_message}`
      );
    }

    if (cvPct !== null) {
      notes.push(
        `Glycemic Variability: Coefficient of variation is ${cvPct.toFixed(1)}% (${cvPct < 36 ? 'within stable <36% threshold' : 'above 36% threshold, indicating higher glucose excursions'}).`
      );
    }

    const fasting = res.context_summary.fasting;
    const afterMeal = res.context_summary.after_meal;
    if (fasting.status === 'ok' && afterMeal.status === 'ok' && fasting.mean !== null && afterMeal.mean !== null) {
      const delta = afterMeal.mean - fasting.mean;
      notes.push(
        `Meal-Context Pattern: Fasting mean is ${formatAnalysisNumber(fasting.mean, unit)} ${unit} (n=${fasting.count}) compared to Post-Meal mean of ${formatAnalysisNumber(afterMeal.mean, unit)} ${unit} (n=${afterMeal.count}), a ${delta >= 0 ? '+' : ''}${formatAnalysisNumber(delta, unit)} ${unit} difference.`
      );
    }

    return notes;
  }, [cvPct, res, targetHighDisplay, targetLowDisplay, unit]);

  return (
    <div className="w-full space-y-5">
      {/* Top Action Bar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">{t.reportsPage.title}</h1>
          <p className="mt-1 text-sm text-[#64748B]">{t.reportsPage.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            onClick={handleDownloadCsv}
            disabled={readings.length === 0}
            className="gs-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{t.reportsPage.downloadCsv}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={!res}
            className="gs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            <span>Print / Save PDF Report</span>
          </button>
        </div>
      </div>

      {(matlabError || importError) && (
        <div className="no-print">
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
            compact
          />
        </div>
      )}

      {/* Printable Ambulatory Glucose Summary Sheet */}
      <div className="gs-card space-y-6 p-6 sm:p-8">
        {/* Document Header */}
        <div className="border-b border-[#E2E8F0] pb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                GlucoSakhi · Clinical Summary Document
              </div>
              <h2 className="mt-1 text-2xl font-bold text-[#0F172A]">
                Ambulatory Glucose Summary Sheet
              </h2>
            </div>
            <div className="text-right text-xs text-[#64748B] tabular-nums">
              <div>Generated: {new Date().toLocaleDateString()}</div>
              <div>Engine: {res?.engine || 'Pending'}</div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F8FAFC] p-4 text-xs sm:grid-cols-4">
            <div>
              <span className="block text-[#64748B]">Patient Name</span>
              <strong className="mt-0.5 block text-sm text-[#0F172A]">
                {settings.displayName || 'Not specified'}
              </strong>
            </div>
            <div>
              <span className="block text-[#64748B]">Age</span>
              <strong className="mt-0.5 block text-sm text-[#0F172A] tabular-nums">
                {settings.age || '—'}
              </strong>
            </div>
            <div>
              <span className="block text-[#64748B]">Report Period</span>
              <strong className="mt-0.5 block text-sm text-[#0F172A] tabular-nums">
                Last {periodDays} days ({periodReadings.length} readings)
              </strong>
            </div>
            <div>
              <span className="block text-[#64748B]">Clinician Target Range</span>
              <strong className="mt-0.5 block text-sm text-[#0F766E] tabular-nums">
                {targetLowDisplay !== null && targetHighDisplay !== null
                  ? `${targetLowDisplay}–${targetHighDisplay} ${unit}`
                  : 'Unconfigured'}
              </strong>
            </div>
          </div>
        </div>

        {/* 1. Glycemic Control & Statistical Metrics */}
        <section>
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">
            1. Glycemic Control & Statistical Metrics
          </h3>
          {res ? (
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl bg-[#F8FAFC] p-4">
                <div className="text-xs text-[#64748B]">Mean / Median</div>
                <div className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
                  {formatAnalysisNumber(res.descriptive_stats.mean, unit)} /{' '}
                  {formatAnalysisNumber(res.descriptive_stats.median, unit)} {unit}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-4">
                <div className="text-xs text-[#64748B]">SD / Variability (CV%)</div>
                <div className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
                  {formatAnalysisNumber(res.descriptive_stats.std_dev, unit)} {unit} ·{' '}
                  {cvPct !== null ? `${cvPct.toFixed(1)}%` : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#F0FDFA] p-4">
                <div className="text-xs text-[#0F766E]">Time in Target Range</div>
                <div className="mt-1 text-lg font-bold text-[#0F766E] tabular-nums">
                  {res.time_in_range.status === 'ok' && res.time_in_range.within_pct !== null
                    ? `${res.time_in_range.within_pct.toFixed(1)}%`
                    : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-4">
                <div className="text-xs text-[#64748B]">Est. HbA1c & Min–Max</div>
                <div className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
                  {ea1cPct !== null ? `${ea1cPct.toFixed(1)}%` : '—'}{' '}
                  <span className="text-xs font-normal text-[#64748B]">
                    ({formatAnalysisNumber(res.descriptive_stats.min, unit)}–
                    {formatAnalysisNumber(res.descriptive_stats.max, unit)})
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-[#64748B]">
              No analyzed metrics available for this period yet.
            </p>
          )}
        </section>

        {/* 2. Automated Clinical Pattern Notes */}
        <section>
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">
            2. Automated Clinical Pattern Notes
          </h3>
          {clinicalNotes.length > 0 ? (
            <ul className="mt-3 space-y-2 rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#0F172A]">
              {clinicalNotes.map((note, idx) => (
                <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-[#64748B]">
              Add more readings to generate automated clinical pattern notes.
            </p>
          )}
        </section>

        {/* 3. Chronological Reading Log Table */}
        <section>
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">
            3. Chronological Reading Log ({periodReadings.length})
          </h3>
          <div className="mt-3 overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Glucose ({unit})</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Context</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {periodReadings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-[#64748B]">
                      No readings recorded in this {periodDays}-day period.
                    </td>
                  </tr>
                ) : (
                  periodReadings.map((r) => {
                    const st = getTargetStatusForValue(
                      r.glucose_mgdl,
                      settings.targetLowMgdl,
                      settings.targetHighMgdl
                    );
                    return (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A] tabular-nums">
                          {r.date}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748B] tabular-nums">{r.time}</td>
                        <td className="px-4 py-2.5 font-bold text-[#0F172A] tabular-nums">
                          {formatGlucoseValue(r.glucose_mgdl, unit)}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            status={st}
                            label={
                              st === 'within'
                                ? 'Within'
                                : st === 'above'
                                  ? 'Above'
                                  : st === 'below'
                                    ? 'Below'
                                    : 'Unset'
                            }
                          />
                        </td>
                        <td className="px-4 py-2.5 text-[#0F766E] font-medium">
                          {t.contexts[r.context]}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[#64748B]">
                          {r.notes || '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Medical Disclaimer */}
        <div className="flex items-start gap-3 rounded-xl bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#64748B]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
          <p>{t.reportsPage.disclaimer}</p>
        </div>
      </div>
    </div>
  );
};
