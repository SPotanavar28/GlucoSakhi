import React, { useMemo, useRef, useState } from 'react';
import { Download, Edit2, Search, Trash2, Upload } from 'lucide-react';
import { GlucoseReading, ReadingContext, UserSettings } from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { formatGlucoseValue } from '../services/storage';
import { exportReadingsToCsv, importReadingsFromCsv } from '../services/csv';
import { StatusBadge, getTargetStatusForValue } from '../components/StatusBadge';
import { ConfirmModal } from '../components/ConfirmModal';

interface MyReadingsPageProps {
  readings: GlucoseReading[];
  settings: UserSettings;
  t: Translations;
  onEdit: (reading: GlucoseReading) => void;
  onDelete: (id: string) => void;
  onImportCsvReadings: (readings: GlucoseReading[]) => void;
}

const CONTEXT_FILTERS: Array<'All' | ReadingContext> = [
  'All',
  'Fasting',
  'Before Meal',
  '1-Hour After Meal',
  '2-Hour After Meal',
  'Other',
];

export const MyReadingsPage: React.FC<MyReadingsPageProps> = ({
  readings,
  settings,
  t,
  onEdit,
  onDelete,
  onImportCsvReadings,
}) => {
  const [search, setSearch] = useState('');
  const [contextFilter, setContextFilter] = useState<'All' | ReadingContext>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState('');
  const csvInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return readings.filter((r) => {
      if (contextFilter !== 'All' && r.context !== contextFilter) return false;
      if (dateFrom && r.date < dateFrom) return false;
      if (dateTo && r.date > dateTo) return false;
      if (q) {
        const hay = `${r.date} ${r.time} ${r.glucose_mgdl} ${r.context} ${r.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [readings, search, contextFilter, dateFrom, dateTo]);

  const handleExportCsv = () => {
    const csv = exportReadingsToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'glucosakhi_readings.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { readings: imported, skippedRows } = importReadingsFromCsv(text);
      onImportCsvReadings(imported);
      setImportFeedback(
        `Imported ${imported.length} reading(s)${skippedRows > 0 ? ` (${skippedRows} invalid row(s) skipped)` : ''}.`
      );
    } catch (err) {
      setImportFeedback(err instanceof Error ? err.message : 'Failed to import CSV.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#292536] sm:text-3xl">{t.readingsPage.title}</h1>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="gs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <Download className="h-4 w-4" />
            <span>{t.readingsPage.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="gs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <Upload className="h-4 w-4" />
            <span>{t.readingsPage.importCsv}</span>
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleCsvUpload}
          />
        </div>
      </div>

      {importFeedback && (
        <div className="rounded-xl border border-[#DCD0EA] bg-[#F4F0FA] px-4 py-2.5 text-xs font-medium text-[#514568]">
          {importFeedback}
        </div>
      )}

      {/* Search & Filters */}
      <div className="gs-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-[#817C89]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.readingsPage.searchPlaceholder}
            className="w-full rounded-xl border border-[#DCD0EA] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#514568] focus:outline-none"
          />
        </div>
        <select
          value={contextFilter}
          onChange={(e) => setContextFilter(e.target.value as 'All' | ReadingContext)}
          className="rounded-xl border border-[#DCD0EA] bg-white px-3 py-2 text-sm focus:border-[#514568] focus:outline-none"
        >
          {CONTEXT_FILTERS.map((ctx) => (
            <option key={ctx} value={ctx}>
              {ctx === 'All' ? t.readingsPage.allContexts : t.contexts[ctx]}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="From date"
          className="rounded-xl border border-[#DCD0EA] bg-white px-3 py-2 text-sm focus:border-[#514568] focus:outline-none"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="To date"
          className="rounded-xl border border-[#DCD0EA] bg-white px-3 py-2 text-sm focus:border-[#514568] focus:outline-none"
        />
      </div>

      {/* Records List */}
      {filtered.length === 0 ? (
        <div className="gs-card p-8 text-center text-sm text-[#817C89]">{t.readingsPage.noMatches}</div>
      ) : settings.mode === 'simple' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filtered.map((r) => {
            const st = getTargetStatusForValue(
              r.glucose_mgdl,
              settings.targetLowMgdl,
              settings.targetHighMgdl
            );
            return (
              <div key={r.id} className="gs-card flex flex-col justify-between gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-3xl font-bold text-[#292536]">
                      {formatGlucoseValue(r.glucose_mgdl, settings.unit)}{' '}
                      <span className="text-base font-medium text-[#514568]">{settings.unit}</span>
                    </div>
                    <div className="mt-1 text-sm text-[#817C89]">
                      {r.date} · {r.time}
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-[#514568]">
                      {t.contexts[r.context]}
                    </div>
                    {r.notes && <p className="mt-2 text-xs text-[#817C89]">{r.notes}</p>}
                  </div>
                  <StatusBadge
                    status={st}
                    label={st === 'within' ? 'Target' : st === 'above' ? 'High' : st === 'below' ? 'Low' : '—'}
                  />
                </div>
                <div className="flex gap-2 border-t border-[#F4F0FA] pt-3">
                  <button
                    type="button"
                    onClick={() => onEdit(r)}
                    className="gs-btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    {t.readingsPage.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(r.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F2C6C6] bg-[#FCEEEE] py-2 text-xs font-semibold text-[#B54949]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.readingsPage.delete}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="gs-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DFF0] bg-[#F4F0FA]/70 text-xs uppercase text-[#514568]">
                <tr>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Time</th>
                  <th className="px-4 py-3.5">Glucose ({settings.unit})</th>
                  <th className="px-4 py-3.5">Context</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Notes</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F0FA]">
                {filtered.map((r) => {
                  const st = getTargetStatusForValue(
                    r.glucose_mgdl,
                    settings.targetLowMgdl,
                    settings.targetHighMgdl
                  );
                  return (
                    <tr key={r.id} className="hover:bg-[#FFFCF8]">
                      <td className="px-4 py-3 font-medium text-[#292536]">{r.date}</td>
                      <td className="px-4 py-3 text-[#817C89]">{r.time}</td>
                      <td className="px-4 py-3 font-bold text-[#292536]">
                        {formatGlucoseValue(r.glucose_mgdl, settings.unit)}
                      </td>
                      <td className="px-4 py-3 text-[#514568]">{t.contexts[r.context]}</td>
                      <td className="px-4 py-3">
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
                      <td className="max-w-xs truncate px-4 py-3 text-xs text-[#817C89]">
                        {r.notes || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => onEdit(r)}
                            className="rounded-lg p-1.5 text-[#514568] hover:bg-[#F4F0FA]"
                            aria-label="Edit reading"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetId(r.id)}
                            className="rounded-lg p-1.5 text-[#C95B5B] hover:bg-[#FCEEEE]"
                            aria-label="Delete reading"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteTargetId !== null}
        title={t.readingsPage.confirmDeleteTitle}
        body={t.readingsPage.confirmDeleteBody}
        confirmLabel={t.readingsPage.confirmDeleteBtn}
        cancelLabel={t.addForm.cancelBtn}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) onDelete(deleteTargetId);
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};
