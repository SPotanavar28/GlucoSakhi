import React from 'react';
import { GlucoseUnit, Language, MatlabContextSummary } from '../types/glucosakhi';
import { formatAnalysisNumber } from '../services/storage';

interface MealContextComparisonProps {
  contextSummary: MatlabContextSummary;
  unit: GlucoseUnit;
  language: Language;
}

export const MealContextComparison: React.FC<MealContextComparisonProps> = ({
  contextSummary,
  unit,
  language,
}) => {
  const rows = [
    {
      key: 'fasting',
      title: language === 'kn' ? 'ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ' : 'Fasting',
      data: contextSummary.fasting,
      barColor: '#0F766E',
      bgFill: 'bg-[#F0FDFA]',
    },
    {
      key: 'before_meal',
      title: language === 'kn' ? 'ಊಟಕ್ಕೆ ಮೊದಲು' : 'Before Meal',
      data: contextSummary.before_meal,
      barColor: '#0D9488',
      bgFill: 'bg-[#F8FAFC]',
    },
    {
      key: 'after_meal',
      title: language === 'kn' ? 'ಊಟದ ನಂತರ' : 'After Meal',
      data: contextSummary.after_meal,
      barColor: '#D97706',
      bgFill: 'bg-[#F8FAFC]',
    },
  ];

  const validMeans = rows
    .filter((r) => r.data.status === 'ok' && r.data.mean !== null)
    .map((r) => r.data.mean as number);
  const maxMean = validMeans.length > 0 ? Math.max(...validMeans, unit === 'mmol/L' ? 12 : 220) : 220;

  const afterMean = contextSummary.after_meal.status === 'ok' ? contextSummary.after_meal.mean : null;
  const baselineMean =
    contextSummary.before_meal.status === 'ok' && contextSummary.before_meal.mean !== null
      ? contextSummary.before_meal.mean
      : contextSummary.fasting.status === 'ok'
        ? contextSummary.fasting.mean
        : null;
  const spikeDelta =
    afterMean !== null && baselineMean !== null ? afterMean - baselineMean : null;

  return (
    <div className="space-y-4">
      {spikeDelta !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F0FDFA] px-4 py-2.5">
          <span className="text-xs font-semibold text-[#0F766E]">
            {language === 'kn' ? 'ಊಟದ ನಂತರದ ಏರಿಕೆ (Delta)' : 'Post-Meal Spike Delta'}
          </span>
          <span className="rounded-full bg-white px-3 py-0.5 text-xs font-bold text-[#0F766E] tabular-nums shadow-soft">
            {spikeDelta > 0 ? '+' : ''}
            {formatAnalysisNumber(spikeDelta, unit)} {unit}
          </span>
        </div>
      )}

      <div className="space-y-3">
        {rows.map((row) => {
          const isOk = row.data.status === 'ok' && row.data.mean !== null;
          const pct = isOk ? Math.min(100, Math.max(8, ((row.data.mean as number) / maxMean) * 100)) : 0;

          return (
            <div key={row.key} className={`rounded-2xl ${row.bgFill} p-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[#0F172A]">{row.title}</div>
                  <div className="text-xs text-[#64748B] tabular-nums">
                    {isOk
                      ? language === 'kn'
                        ? `${row.data.count} ಅಳತೆಗಳು`
                        : `${row.data.count} readings`
                      : language === 'kn'
                        ? `ಸಾಕಷ್ಟು ಡೇಟಾ ಇಲ್ಲ (${row.data.count}/3)`
                        : `Insufficient data (${row.data.count}/3 required)`}
                  </div>
                </div>
                <div className="text-xl font-bold text-[#0F172A] tabular-nums">
                  {isOk ? `${formatAnalysisNumber(row.data.mean, unit)} ${unit}` : '—'}
                </div>
              </div>

              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: row.barColor,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-sm text-[#64748B]">
        {language === 'kn'
          ? 'ಖಾಲಿ ಹೊಟ್ಟೆ, ಊಟಕ್ಕೆ ಮುಂಚಿನ ಮತ್ತು ಊಟದ ನಂತರದ ಅಳತೆಗಳ ನಡುವಿನ ವ್ಯತ್ಯಾಸವನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಲೆಕ್ಕಹಾಕಲಾಗಿದೆ (ಕನಿಷ್ಠ 3 ಅಳತೆಗಳು ಅಗತ್ಯ).'
          : 'Proportional averages for fasting, pre-meal, and post-meal readings whenever at least 3 observations are available.'}
      </p>
    </div>
  );
};
