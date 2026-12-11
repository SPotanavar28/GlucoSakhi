import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  const cards = [
    {
      key: 'fasting',
      title: language === 'kn' ? 'ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ' : 'Fasting',
      data: contextSummary.fasting,
    },
    {
      key: 'before_meal',
      title: language === 'kn' ? 'ಊಟಕ್ಕೆ ಮೊದಲು' : 'Before Meal',
      data: contextSummary.before_meal,
    },
    {
      key: 'after_meal',
      title: language === 'kn' ? 'ಊಟದ ನಂತರ' : 'After Meal',
      data: contextSummary.after_meal,
    },
  ];

  const readyCategories = cards.filter((c) => c.data.status === 'ok' && c.data.mean !== null);
  const canCompare = readyCategories.length >= 2;

  const chartData = readyCategories.map((c) => ({
    name: c.title,
    average: Number(formatAnalysisNumber(c.data.mean, unit, unit === 'mmol/L' ? 1 : 0)),
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {cards.map((card) => {
          const isOk = card.data.status === 'ok' && card.data.mean !== null;
          return (
            <div
              key={card.key}
              className="rounded-2xl border border-[#E6DFF0] bg-[#F4F0FA]/55 p-4"
            >
              <div className="text-xs font-semibold uppercase tracking-wide text-[#817C89]">
                {card.title}
              </div>
              <div className="mt-2 text-2xl font-bold text-[#292536]">
                {isOk ? `${formatAnalysisNumber(card.data.mean, unit)} ${unit}` : '—'}
              </div>
              <div className="mt-1 text-xs text-[#817C89]">
                {isOk
                  ? language === 'kn'
                    ? `${card.data.count} ಅಳತೆಗಳು`
                    : `${card.data.count} readings`
                  : language === 'kn'
                    ? `ಸಾಕಷ್ಟು ಡೇಟಾ ಇಲ್ಲ (${card.data.count}/3)`
                    : `Insufficient data (${card.data.count}/3 required)`}
              </div>
            </div>
          );
        })}
      </div>

      {canCompare ? (
        <div style={{ width: '100%', height: 210 }}>
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 20, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid stroke="#ECE5F4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: '#817C89', fontSize: 12 }}
                axisLine={{ stroke: '#DCD0EA' }}
                tickLine={false}
              />
              <YAxis tick={{ fill: '#817C89', fontSize: 12 }} axisLine={false} tickLine={false} width={56} />
              <Tooltip
                formatter={(value: number) => [`${value} ${unit}`, language === 'kn' ? 'ಸರಾಸರಿ' : 'Average']}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#DCD0EA',
                  borderRadius: '12px',
                  fontSize: '13px',
                }}
              />
              <Bar dataKey="average" fill="#8D7BA8" radius={[8, 8, 0, 0]} maxBarSize={52}>
                <LabelList dataKey="average" position="top" fill="#292536" fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#DCD0EA] bg-[#FFFCF8] px-4 py-3 text-xs text-[#817C89]">
          {language === 'kn'
            ? 'ಹೋಲಿಕೆ ಚಾರ್ಟ್ ತೋರಿಸಲು ಕನಿಷ್ಠ ಎರಡು ವಿಭಾಗಗಳಲ್ಲಿ ತಲಾ 3 ಅಥವಾ ಹೆಚ್ಚು ಅಳತೆಗಳು ಬೇಕಾಗುತ್ತವೆ.'
            : 'Comparison chart is hidden until at least two meal contexts have 3 or more recorded readings each.'}
        </div>
      )}

      <p className="text-sm text-[#817C89]">
        {language === 'kn'
          ? 'ಖಾಲಿ ಹೊಟ್ಟೆ, ಊಟಕ್ಕೆ ಮುಂಚಿನ ಮತ್ತು ಊಟದ ನಂತರದ ಅಳತೆಗಳ ನಡುವಿನ ವ್ಯತ್ಯಾಸವನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಲೆಕ್ಕಹಾಕಲಾಗಿದೆ (ಕನಿಷ್ಠ 3 ಅಳತೆಗಳು ಅಗತ್ಯ).'
          : 'Separate averages are calculated for fasting, pre-meal, and post-meal readings whenever at least 3 observations are available.'}
      </p>
    </div>
  );
};
