import React, { useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { GlucoseReading, ReadingContext, UserSettings } from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { MGDL_PER_MMOLL, toTimestampSeconds } from '../services/storage';
import { StatusBadge, getTargetStatusForValue } from '../components/StatusBadge';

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

const QUICK_CONTEXT_TAGS = [
  'Post-Walk',
  'Light Meal',
  'High-Carb Meal',
  'Medication Taken',
  'Hydrated',
  'Stress / Poor Sleep',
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

  const parsedInput = Number(valueInput);
  const hasValidLiveValue = valueInput.trim() !== '' && Number.isFinite(parsedInput) && parsedInput > 0;
  const liveMgdl = hasValidLiveValue
    ? settings.unit === 'mmol/L'
      ? parsedInput * MGDL_PER_MMOLL
      : parsedInput
    : null;
  const liveStatus = getTargetStatusForValue(
    liveMgdl,
    settings.targetLowMgdl,
    settings.targetHighMgdl
  );

  const liveStatusLabels: Record<string, string> = {
    within: settings.language === 'kn' ? 'ಗುರಿ ವ್ಯಾಪ್ತಿಯ ಒಳಗೆ' : 'Within Target',
    above: settings.language === 'kn' ? 'ಗುರಿಗಿಂತ ಹೆಚ್ಚು' : 'Above Target',
    below: settings.language === 'kn' ? 'ಗುರಿಗಿಂತ ಕಡಿಮೆ' : 'Below Target',
    unconfigured: settings.language === 'kn' ? 'ಗುರಿ ನಿಗದಿಯಾಗಿಲ್ಲ' : 'Target Unconfigured',
  };

  const handleAddTag = (tag: string) => {
    const trimmed = notes.trim();
    if (trimmed.toLowerCase().includes(tag.toLowerCase())) return;
    setNotes(trimmed ? `${trimmed} · ${tag}` : tag);
  };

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
    <div className="w-full space-y-5">
      <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">
        {editingReading ? t.addForm.titleEdit : t.addForm.titleAdd}
      </h1>

      <form onSubmit={handleSubmit} className="gs-card space-y-5 p-5 sm:p-7">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-end">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-sm font-semibold text-[#0F172A]">
                {t.addForm.glucoseLabel} ({settings.unit})
              </label>
              {hasValidLiveValue && liveStatus !== 'empty' && (
                <StatusBadge
                  status={liveStatus}
                  label={liveStatusLabels[liveStatus] || liveStatus}
                />
              )}
            </div>
            <input
              type="number"
              step={settings.unit === 'mmol/L' ? '0.1' : '1'}
              min="1"
              required
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              placeholder={settings.unit === 'mmol/L' ? 'e.g., 6.5' : 'e.g., 118'}
              className="mt-2 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5 text-3xl font-bold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-[#0F172A]">{t.addForm.dateLabel}</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-base tabular-nums focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#0F172A]">{t.addForm.timeLabel}</label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-base tabular-nums focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#0F172A]">
            {t.addForm.contextLabel}
          </label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {CONTEXT_OPTIONS.map((opt) => {
              const selected = context === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setContext(opt)}
                  className={`rounded-xl border px-3.5 py-3 text-sm font-semibold transition ${
                    selected
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F0FDFA] hover:text-[#0F766E]'
                  }`}
                >
                  {t.contexts[opt]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#0F172A]">{t.addForm.notesLabel}</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_CONTEXT_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleAddTag(tag)}
                className="rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-3 py-1 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]"
              >
                + {tag}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.addForm.notesPlaceholder}
            className="mt-2.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm focus:border-[#0F766E] focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {savedBanner && (
          <div className="flex items-center gap-2 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] px-4 py-3 text-sm font-semibold text-[#0F766E]">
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
