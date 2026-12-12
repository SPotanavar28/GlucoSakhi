import React, { useRef, useState } from 'react';
import { Check, Download, Trash2, Upload } from 'lucide-react';
import {
  AppMode,
  GlucoseReading,
  GlucoseUnit,
  Language,
  TextSize,
  UserSettings,
} from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import {
  MGDL_PER_MMOLL,
  createJsonBackupPayload,
  parseJsonBackupPayload,
} from '../services/storage';
import { ConfirmModal } from '../components/ConfirmModal';

interface SettingsPageProps {
  settings: UserSettings;
  readings: GlucoseReading[];
  t: Translations;
  onUpdateSettings: (next: UserSettings) => void;
  onRestoreBackup: (readings: GlucoseReading[], settings?: Partial<UserSettings>) => void;
  onDeleteAllData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  readings,
  t,
  onUpdateSettings,
  onRestoreBackup,
  onDeleteAllData,
}) => {
  const [displayName, setDisplayName] = useState(settings.displayName);
  const [age, setAge] = useState(settings.age);
  const [unit, setUnit] = useState<GlucoseUnit>(settings.unit);
  const [lowInput, setLowInput] = useState(
    settings.targetLowMgdl !== null
      ? settings.unit === 'mmol/L'
        ? (settings.targetLowMgdl / MGDL_PER_MMOLL).toFixed(1)
        : String(settings.targetLowMgdl)
      : ''
  );
  const [highInput, setHighInput] = useState(
    settings.targetHighMgdl !== null
      ? settings.unit === 'mmol/L'
        ? (settings.targetHighMgdl / MGDL_PER_MMOLL).toFixed(1)
        : String(settings.targetHighMgdl)
      : ''
  );
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const handleSaveProfileAndTargets = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    let lowMgdl: number | null = null;
    let highMgdl: number | null = null;
    if (lowInput.trim() !== '' || highInput.trim() !== '') {
      const l = Number(lowInput);
      const h = Number(highInput);
      if (!Number.isFinite(l) || !Number.isFinite(h) || l <= 0 || l >= h) {
        setError('Lower target must be a positive number smaller than upper target.');
        return;
      }
      lowMgdl = unit === 'mmol/L' ? Math.round(l * MGDL_PER_MMOLL * 10) / 10 : l;
      highMgdl = unit === 'mmol/L' ? Math.round(h * MGDL_PER_MMOLL * 10) / 10 : h;
    }

    onUpdateSettings({
      ...settings,
      displayName: displayName.trim(),
      age: age.trim(),
      unit,
      targetLowMgdl: lowMgdl,
      targetHighMgdl: highMgdl,
    });
    setNotice(t.settingsPage.savedNotice);
  };

  const handleApplyDemoTarget = () => {
    const low = unit === 'mmol/L' ? (70 / MGDL_PER_MMOLL).toFixed(1) : '70';
    const high = unit === 'mmol/L' ? (180 / MGDL_PER_MMOLL).toFixed(1) : '180';
    setLowInput(low);
    setHighInput(high);
    onUpdateSettings({
      ...settings,
      unit,
      targetLowMgdl: 70,
      targetHighMgdl: 180,
    });
    setNotice('Demo target range (70–180 mg/dL) applied for testing.');
  };

  const handleClearTarget = () => {
    setLowInput('');
    setHighInput('');
    onUpdateSettings({
      ...settings,
      targetLowMgdl: null,
      targetHighMgdl: null,
    });
    setNotice('Target range cleared.');
  };

  const handleDownloadBackup = () => {
    const json = createJsonBackupPayload(readings, settings);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `glucosakhi_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseJsonBackupPayload(text);
      onRestoreBackup(restored.readings, restored.settings);
      setNotice(`Restored ${restored.readings.length} reading(s) from backup.`);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON backup file.');
    }
    e.target.value = '';
  };

  return (
    <div className="w-full space-y-5">
      <h1 className="text-2xl font-bold text-[#292536] sm:text-3xl">{t.settingsPage.title}</h1>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#BFE0E6] bg-[#EAF4F6] px-4 py-3 text-sm font-semibold text-[#2E7D8C]">
          <Check className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#F2C6C6] bg-[#FCEEEE] px-4 py-3 text-sm text-[#B54949]">
          {error}
        </div>
      )}

      {/* Language & Display Mode */}
      <div className="gs-card space-y-5 p-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <div className="text-sm font-semibold text-[#292536]">{t.languageLabel}</div>
            <div className="mt-2 flex gap-2">
              {(['en', 'kn'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, language: lang })}
                  className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${
                    settings.language === lang
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                  }`}
                >
                  {lang === 'en' ? 'English' : 'ಕನ್ನಡ'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-sm font-semibold text-[#292536]">Display Mode</div>
            <div className="mt-2 flex gap-2">
              {(['simple', 'detailed'] as AppMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, mode: m })}
                  className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${
                    settings.mode === m
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                  }`}
                >
                  {m === 'simple' ? t.simpleMode : t.detailedMode}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Profile & Target Range */}
      <form onSubmit={handleSaveProfileAndTargets} className="gs-card space-y-5 p-6">
        <h2 className="text-lg font-bold text-[#292536]">{t.settingsPage.profileSection}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-[#817C89]">
              {t.settingsPage.displayName}
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCD0EA] px-3 py-2 text-sm focus:border-[#514568] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#817C89]">{t.settingsPage.age}</label>
            <input
              type="number"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCD0EA] px-3 py-2 text-sm focus:border-[#514568] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#817C89]">{t.settingsPage.unit}</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as GlucoseUnit)}
              className="mt-1 w-full rounded-xl border border-[#DCD0EA] bg-white px-3 py-2 text-sm focus:border-[#514568] focus:outline-none"
            >
              <option value="mg/dL">mg/dL</option>
              <option value="mmol/L">mmol/L</option>
            </select>
          </div>
        </div>

        <div className="border-t border-[#F4F0FA] pt-4">
          <h3 className="text-base font-bold text-[#292536]">{t.settingsPage.targetSection}</h3>
          <p className="mt-1 text-xs text-[#817C89]">{t.settingsPage.targetNote}</p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#817C89]">
                {t.settingsPage.targetLow} ({unit})
              </label>
              <input
                type="number"
                step="any"
                value={lowInput}
                onChange={(e) => setLowInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCD0EA] px-3 py-2 text-sm focus:border-[#514568] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#817C89]">
                {t.settingsPage.targetHigh} ({unit})
              </label>
              <input
                type="number"
                step="any"
                value={highInput}
                onChange={(e) => setHighInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCD0EA] px-3 py-2 text-sm focus:border-[#514568] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" className="gs-btn-primary px-5 py-2 text-sm">
              Save Preferences
            </button>
            <button
              type="button"
              onClick={handleApplyDemoTarget}
              className="gs-btn-secondary px-4 py-2 text-xs"
            >
              {t.settingsPage.applyDemoTarget}
            </button>
            <button
              type="button"
              onClick={handleClearTarget}
              className="rounded-xl border border-[#E6DFF0] px-4 py-2 text-xs font-semibold text-[#817C89] hover:bg-[#F4F0FA]"
            >
              {t.settingsPage.clearTarget}
            </button>
          </div>
        </div>
      </form>

      {/* Accessibility & Backup Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Accessibility & Voice */}
      <div className="gs-card space-y-4 p-6">
        <h2 className="text-lg font-bold text-[#292536]">{t.settingsPage.accessibilitySection}</h2>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-[#292536]">{t.settingsPage.textSize}</div>
          </div>
          <div className="flex gap-2">
            {(['normal', 'large'] as TextSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, textSize: sz })}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold ${
                  settings.textSize === sz
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                }`}
              >
                {sz === 'normal' ? t.settingsPage.normal : t.settingsPage.large}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 pt-2">
          <span className="text-sm font-semibold text-[#292536]">{t.settingsPage.voiceEnabled}</span>
          <input
            type="checkbox"
            checked={settings.voiceEnabled}
            onChange={(e) => onUpdateSettings({ ...settings, voiceEnabled: e.target.checked })}
            className="h-5 w-5 accent-[#0F766E]"
          />
        </label>

        <div>
          <label className="block text-xs font-medium text-[#817C89]">
            Voice Speed: {settings.voiceRate.toFixed(2)}x
          </label>
          <input
            type="range"
            min="0.7"
            max="1.2"
            step="0.05"
            value={settings.voiceRate}
            onChange={(e) => onUpdateSettings({ ...settings, voiceRate: Number(e.target.value) })}
            className="mt-1 w-full accent-[#0F766E]"
          />
        </div>
      </div>

      {/* Backup, Restore & Delete */}
      <div className="gs-card space-y-4 p-6">
        <h2 className="text-lg font-bold text-[#292536]">{t.settingsPage.dataSection}</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="gs-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Download className="h-4 w-4" />
            <span>{t.settingsPage.backupJson}</span>
          </button>
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="gs-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Upload className="h-4 w-4" />
            <span>{t.settingsPage.restoreJson}</span>
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleRestoreFile}
          />
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#F2C6C6] bg-[#FCEEEE] px-4 py-2.5 text-sm font-semibold text-[#B54949] hover:bg-[#FADDDD]"
          >
            <Trash2 className="h-4 w-4" />
            <span>{t.settingsPage.deleteAll}</span>
          </button>
        </div>
      </div>
      </div>

      <ConfirmModal
        open={confirmReset}
        title={t.settingsPage.deleteAll}
        body={t.settingsPage.deleteAllConfirm}
        confirmLabel={t.readingsPage.confirmDeleteBtn}
        cancelLabel={t.addForm.cancelBtn}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          onDeleteAllData();
        }}
      />
    </div>
  );
};
