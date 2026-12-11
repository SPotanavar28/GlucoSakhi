import React, { useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { GlucoseReading, ReadingContext, UserSettings } from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { MGDL_PER_MMOLL, toTimestampSeconds } from '../services/storage';

interface AddReadingPageProps {
  settings: UserSettings;
  t: Translations;
  editingReading: GlucoseReading | null;
  onSave: (reading: GlucoseReading, isEdit: boolean) => void;
  onCancel: () => void;
}

const CONTEXT_OPTIONS: ReadingContext[] = [
  'Fasting',
  'Before Meal',
  '1-Hour After Meal',
  '2-Hour After Meal',
  'Other',
];

function localDateNow(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localTimeNow(): string {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export const AddReadingPage: React.FC<AddReadingPageProps> = ({
  settings,
  t,
  editingReading,
  onSave,
  onCancel,
}) => {
  const initialDisplayValue = editingReading
    ? settings.unit === 'mmol/L'
      ? (editingReading.glucose_mgdl / MGDL_PER_MMOLL).toFixed(1)
      : String(editingReading.glucose_mgdl)
    : '';

  const [valueInput, setValueInput] = useState(initialDisplayValue);
  const [date, setDate] = useState(editingReading?.date || localDateNow());
  const [time, setTime] = useState(editingReading?.time || localTimeNow());
  const [context, setContext] = useState<ReadingContext>(editingReading?.context || 'Fasting');
  const [notes, setNotes] = useState(editingReading?.notes || '');
  const [error, setError] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const numeric = Number(valueInput);
    const mgdl = settings.unit === 'mmol/L' ? numeric * MGDL_PER_MMOLL : numeric;

    if (!Number.isFinite(numeric) || mgdl <= 0 || mgdl > 1200) {
      setError(
        settings.language === 'kn'
          ? 'ದಯವಿಟ್ಟು 1 ರಿಂದ 1200 mg/dL ನಡುವಿನ ಮಾನ್ಯ ಸಕ್ಕರೆ ಮೌಲ್ಯವನ್ನು ನಮೂದಿಸಿ.'
          : 'Please enter a valid glucose reading (between 1 and 1200 mg/dL).'
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      setError('Please select a valid date and time.');
      return;
    }

    const nowIso = new Date().toISOString();
    const record: GlucoseReading = {
      id: editingReading?.id || `gs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      glucose_mgdl: Math.round(mgdl * 10) / 10,
      date,
      time,
      context,
      notes: notes.trim(),
      timestamp: toTimestampSeconds(date, time),
      created_at: editingReading?.created_at || nowIso,
      updated_at: nowIso,
    };

    setSavedBanner(true);
    onSave(record, Boolean(editingReading));
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-[#292536] sm:text-3xl">
        {editingReading ? t.addForm.titleEdit : t.addForm.titleAdd}
      </h1>

      <form onSubmit={handleSubmit} className="gs-card space-y-6 p-6 sm:p-8">
        <div>
          <label className="block text-sm font-semibold text-[#292536]">
            {t.addForm.glucoseLabel} ({settings.unit})
          </label>
          <input
            type="number"
            step={settings.unit === 'mmol/L' ? '0.1' : '1'}
            min="1"
            required
            value={valueInput}
            onChange={(e) => setValueInput(e.target.value)}
            placeholder={settings.unit === 'mmol/L' ? 'e.g., 6.5' : 'e.g., 118'}
            className="mt-2 w-full rounded-2xl border border-[#DCD0EA] bg-[#FFFCF8] px-4 py-4 text-3xl font-bold text-[#292536] focus:border-[#514568] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-semibold text-[#292536]">{t.addForm.dateLabel}</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#DCD0EA] bg-white px-4 py-3 text-base focus:border-[#514568] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#292536]">{t.addForm.timeLabel}</label>
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#DCD0EA] bg-white px-4 py-3 text-base focus:border-[#514568] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#292536]">
            {t.addForm.contextLabel}
          </label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {CONTEXT_OPTIONS.map((opt) => {
              const selected = context === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setContext(opt)}
                  className={`rounded-xl border px-3.5 py-3 text-sm font-semibold transition ${
                    selected
                      ? 'border-[#514568] bg-[#514568] text-white'
                      : 'border-[#DCD0EA] bg-[#F4F0FA]/50 text-[#292536] hover:bg-[#F4F0FA]'
                  }`}
                >
                  {t.contexts[opt]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#292536]">{t.addForm.notesLabel}</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.addForm.notesPlaceholder}
            className="mt-1.5 w-full rounded-xl border border-[#DCD0EA] bg-white px-4 py-3 text-sm focus:border-[#514568] focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-[#F2C6C6] bg-[#FCEEEE] px-4 py-3 text-sm text-[#B54949]">
            {error}
          </div>
        )}

        {savedBanner && (
          <div className="flex items-center gap-2 rounded-xl border border-[#BFE0E6] bg-[#EAF4F6] px-4 py-3 text-sm font-semibold text-[#2E7D8C]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{t.addForm.savedSuccess}</span>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button type="button" onClick={onCancel} className="gs-btn-secondary px-5 py-3 text-sm">
            {t.addForm.cancelBtn}
          </button>
          <button
            type="submit"
            className="gs-btn-primary inline-flex items-center gap-2 px-6 py-3 text-base"
          >
            <Save className="h-4 w-4" />
            <span>{editingReading ? t.addForm.updateBtn : t.addForm.saveBtn}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
