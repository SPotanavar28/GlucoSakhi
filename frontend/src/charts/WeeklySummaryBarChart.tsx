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
import { GlucoseUnit, Language, MatlabDailySummaryEntry } from '../types/glucosakhi';
import { formatAnalysisNumber } from '../services/storage';

interface WeeklySummaryBarChartProps {
  dailySummary: MatlabDailySummaryEntry[];
  unit: GlucoseUnit;
  language: Language;
}

export const WeeklySummaryBarChart: React.FC<WeeklySummaryBarChartProps> = ({
  dailySummary,
  unit,
  language,
}) => {
  if (!dailySummary || dailySummary.length === 0) {
    return (
      <div className="rounded-2xl bg-[#F8FAFC] p-6 text-center text-sm text-[#64748B]">
        {language === 'kn'
          ? 'ದೈನಂದಿನ ಸರಾಸರಿ ತೋರಿಸಲು ಇನ್ನೂ ಅಳತೆಗಳಿಲ್ಲ.'
          : 'No daily averages available for this period yet.'}
      </div>
    );
  }

  const data = dailySummary.map((d) => ({
    day: d.day_label,
    average: Number(formatAnalysisNumber(d.average, unit, unit === 'mmol/L' ? 1 : 0)),
    count: d.count,
  }));

  return (
    <div>
      <div style={{ width: '100%', height: 260 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 22, right: 12, left: -12, bottom: 4 }}>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="day"
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={{ stroke: '#E2E8F0' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip
              formatter={(value: number) => [`${value} ${unit}`, language === 'kn' ? 'ಸರಾಸರಿ' : 'Daily average']}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '12px',
                fontSize: '13px',
              }}
            />
            <Bar dataKey="average" fill="#0F766E" radius={[8, 8, 0, 0]} maxBarSize={44}>
              <LabelList dataKey="average" position="top" fill="#0F172A" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 text-sm text-[#64748B]">
        {language === 'kn'
          ? 'ಪ್ರತಿ ಬಾರ್ ಆ ದಿನದ ನಿಮ್ಮ ಸರಾಸರಿ ಸಕ್ಕರೆ ಮಟ್ಟವನ್ನು ತೋರಿಸುತ್ತದೆ.'
          : 'Each bar shows your average blood glucose for that day across the recent active days.'}
      </p>
    </div>
  );
};
