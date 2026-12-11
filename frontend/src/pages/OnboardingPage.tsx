import React, { useState } from 'react';
import { ArrowRight, Check, HeartHandshake, Languages, ShieldCheck } from 'lucide-react';
import { AppMode, GlucoseUnit, Language, UserSettings } from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { MGDL_PER_MMOLL } from '../services/storage';
import { Logo } from '../components/Logo';

interface OnboardingPageProps {
  settings: UserSettings;
  t: Translations;
  onUpdateSettings: (next: UserSettings) => void;
  onComplete: () => void;
}

export const OnboardingPage: React.FC<OnboardingPageProps> = ({
  settings,
  t,
  onUpdateSettings,
  onComplete,
}) => {
  const [displayName, setDisplayName] = useState(settings.displayName);
  const [age, setAge] = useState(settings.age);
  const [unit, setUnit] = useState<GlucoseUnit>(settings.unit);
  const [targetLow, setTargetLow] = useState(
    settings.targetLowMgdl !== null
      ? unit === 'mmol/L'
        ? (settings.targetLowMgdl / MGDL_PER_MMOLL).toFixed(1)
        : String(settings.targetLowMgdl)
      : ''
  );
  const [targetHigh, setTargetHigh] = useState(
    settings.targetHighMgdl !== null
      ? unit === 'mmol/L'
        ? (settings.targetHighMgdl / MGDL_PER_MMOLL).toFixed(1)
        : String(settings.targetHighMgdl)
      : ''
  );
  const [errorMsg, setErrorMsg] = useState('');

  const handleLanguage = (lang: Language) => {
    onUpdateSettings({ ...settings, language: lang });
  };

  const handleMode = (mode: AppMode) => {
    onUpdateSettings({ ...settings, mode });
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    let lowMgdl: number | null = null;
    let highMgdl: number | null = null;

    if (targetLow.trim() !== '' || targetHigh.trim() !== '') {
      const lowNum = Number(targetLow);
      const highNum = Number(targetHigh);
      if (!Number.isFinite(lowNum) || !Number.isFinite(highNum) || lowNum <= 0 || lowNum >= highNum) {
        setErrorMsg(
          settings.language === 'kn'
            ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಕನಿಷ್ಠ ಮತ್ತು ಗರಿಷ್ಠ ಗುರಿ ಮೌಲ್ಯಗಳನ್ನು ನಮೂದಿಸಿ (ಕನಿಷ್ಠ < ಗರಿಷ್ಠ).'
            : 'Please enter valid lower and upper target values (lower must be less than upper), or leave both blank.'
        );
        return;
      }
      lowMgdl = unit === 'mmol/L' ? Math.round(lowNum * MGDL_PER_MMOLL * 10) / 10 : lowNum;
      highMgdl = unit === 'mmol/L' ? Math.round(highNum * MGDL_PER_MMOLL * 10) / 10 : highNum;
    }

    onUpdateSettings({
      ...settings,
      onboarded: true,
      displayName: displayName.trim(),
      age: age.trim(),
      unit,
      targetLowMgdl: lowMgdl,
      targetHighMgdl: highMgdl,
    });
    onComplete();
  };

  return (
    <div className="min-h-screen bg-[#FFFCF8] px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Hero Card */}
        <div className="gs-card overflow-hidden border-[#DCD0EA] bg-white p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Logo subtitle={t.brandDevanagari} />
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F2DCE2]/70 px-3.5 py-1.5 text-xs font-semibold text-[#514568]">
              <HeartHandshake className="h-4 w-4" />
              <span>Personal Diabetes Companion</span>
            </div>
          </div>

          <h1 className="mt-7 text-3xl font-bold tracking-tight text-[#292536] sm:text-4xl">
            {t.brand} <span className="font-normal text-[#514568]">({t.brandDevanagari})</span>
          </h1>
          <p className="mt-2 text-lg font-medium text-[#514568]">{t.tagline}</p>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#817C89]">{t.intro}</p>

          <form onSubmit={handleStart} className="mt-8 space-y-7">
            {/* Language Selection */}
            <div>
              <label className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-[#292536]">
                <Languages className="h-4 w-4 text-[#514568]" />
                <span>{t.languageLabel}</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(['en', 'kn'] as Language[]).map((lang) => {
                  const selected = settings.language === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => handleLanguage(lang)}
                      className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left font-semibold transition ${
                        selected
                          ? 'border-[#514568] bg-[#F4F0FA] text-[#514568]'
                          : 'border-[#E6DFF0] bg-white text-[#292536] hover:bg-[#F4F0FA]/40'
                      }`}
                    >
                      <span>{lang === 'en' ? 'English' : 'ಕನ್ನಡ (Kannada)'}</span>
                      {selected && <Check className="h-4 w-4 text-[#514568]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode Selection */}
            <div>
              <label className="mb-2.5 block text-sm font-semibold text-[#292536]">
                {settings.language === 'kn' ? 'ಬಳಕೆಯ ವಿಧಾನವನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Choose Your Experience'}
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    { id: 'simple' as AppMode, title: t.simpleMode, desc: t.simpleModeDesc },
                    { id: 'detailed' as AppMode, title: t.detailedMode, desc: t.detailedModeDesc },
                  ] as const
                ).map((item) => {
                  const selected = settings.mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleMode(item.id)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        selected
                          ? 'border-[#514568] bg-[#F4F0FA]'
                          : 'border-[#E6DFF0] bg-white hover:bg-[#F4F0FA]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#292536]">{item.title}</span>
                        {selected && <Check className="h-4 w-4 text-[#514568]" />}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#817C89]">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Configuration */}
            <div className="rounded-2xl border border-[#E6DFF0] bg-[#FFFCF8] p-5 space-y-4">
              <div className="text-sm font-semibold text-[#514568]">
                {settings.language === 'kn'
                  ? 'ಐಚ್ಛಿಕ ವೈಯಕ್ತಿಕ ಸೆಟ್ಟಿಂಗ್‌ಗಳು'
                  : 'Optional Personal Preferences'}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#817C89]">
                    {t.settingsPage.displayName}
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={settings.language === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು' : 'e.g., Asha'}
                    className="mt-1 w-full rounded-xl border border-[#DCD0EA] bg-white px-3.5 py-2.5 text-sm focus:border-[#514568] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#817C89]">{t.settingsPage.age}</label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g., 58"
                    className="mt-1 w-full rounded-xl border border-[#DCD0EA] bg-white px-3.5 py-2.5 text-sm focus:border-[#514568] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#817C89]">{t.settingsPage.unit}</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as GlucoseUnit)}
                    className="mt-1 w-full rounded-xl border border-[#DCD0EA] bg-white px-3.5 py-2.5 text-sm focus:border-[#514568] focus:outline-none"
                  >
                    <option value="mg/dL">mg/dL</option>
                    <option value="mmol/L">mmol/L</option>
                  </select>
                </div>
              </div>

              <div className="pt-1">
                <div className="text-xs font-semibold text-[#292536]">
                  {t.settingsPage.targetSection} ({unit})
                </div>
                <p className="mt-0.5 text-xs text-[#817C89]">{t.settingsPage.targetNote}</p>
                <div className="mt-2.5 grid grid-cols-2 gap-3 sm:max-w-sm">
                  <input
                    type="number"
                    step="any"
                    value={targetLow}
                    onChange={(e) => setTargetLow(e.target.value)}
                    placeholder={`${t.settingsPage.targetLow} (${unit})`}
                    className="w-full rounded-xl border border-[#DCD0EA] bg-white px-3.5 py-2 text-sm focus:border-[#514568] focus:outline-none"
                  />
                  <input
                    type="number"
                    step="any"
                    value={targetHigh}
                    onChange={(e) => setTargetHigh(e.target.value)}
                    placeholder={`${t.settingsPage.targetHigh} (${unit})`}
                    className="w-full rounded-xl border border-[#DCD0EA] bg-white px-3.5 py-2 text-sm focus:border-[#514568] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-[#F2C6C6] bg-[#FCEEEE] px-4 py-3 text-sm text-[#B54949]">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2 text-xs text-[#817C89]">
                <ShieldCheck className="h-4 w-4 text-[#514568]" />
                <span>
                  {settings.language === 'kn'
                    ? 'ನಿಮ್ಮ ಡೇಟಾ ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಸುರಕ್ಷಿತವಾಗಿ ಉಳಿಯುತ್ತದೆ.'
                    : 'Stored locally on your device. No external tracking.'}
                </span>
              </div>
              <button
                type="submit"
                className="gs-btn-primary inline-flex items-center justify-center gap-2 px-7 py-3.5 text-base"
              >
                <span>{t.startBtn}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
