import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Language, MatlabTimeInRange } from '../types/glucosakhi';

interface TargetRangeDonutChartProps {
  tir: MatlabTimeInRange;
  language: Language;
}

export const TargetRangeDonutChart: React.FC<TargetRangeDonutChartProps> = ({ tir, language }) => {
  if (tir.status !== 'ok' || tir.total_observations === 0) {
    return (
      <div className="rounded-2xl bg-[#F8FAFC] p-6 text-center text-sm text-[#64748B]">
        {tir.status === 'target_not_configured'
          ? language === 'kn'
            ? 'ಶೇಕಡಾವಾರು ನೋಡಲು ದಯವಿಟ್ಟು ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಗುರಿ ವ್ಯಾಪ್ತಿಯನ್ನು ನಮೂದಿಸಿ.'
            : 'Configure your clinician-provided target range in Settings to view target distribution.'
          : language === 'kn'
            ? 'ಈ ಅವಧಿಯಲ್ಲಿ ಅಳತೆಗಳು ಲಭ್ಯವಿಲ್ಲ.'
            : 'No readings available in this period.'}
      </div>
    );
  }

  const data = [
    {
      name: language === 'kn' ? 'ಗುರಿ ಒಳಗೆ' : 'Within target',
      value: tir.within_count,
      pct: tir.within_pct ?? 0,
      color: '#0F766E',
      tileBg: 'bg-[#F0FDFA]',
    },
    {
      name: language === 'kn' ? 'ಗುರಿಗಿಂತ ಹೆಚ್ಚು' : 'Above target',
      value: tir.above_count,
      pct: tir.above_pct ?? 0,
      color: '#D97706',
      tileBg: 'bg-[#F8FAFC]',
    },
    {
      name: language === 'kn' ? 'ಗುರಿಗಿಂತ ಕಡಿಮೆ' : 'Below target',
      value: tir.below_count,
      pct: tir.below_pct ?? 0,
      color: '#DC2626',
      tileBg: 'bg-[#F8FAFC]',
    },
  ];

  const mainPct = Math.round(tir.within_pct ?? 0);

  return (
    <div>
      <div className="relative mx-auto h-56 w-56">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={64}
              outerRadius={88}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number, name: string) => [`${value} readings`, name]}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '12px',
                fontSize: '13px',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold text-[#0F172A] tabular-nums">{mainPct}%</span>
          <span className="text-xs font-medium text-[#64748B]">
            {language === 'kn' ? 'ಗುರಿ ಒಳಗೆ' : 'Within target'}
          </span>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
        {data.map((d) => (
          <div key={d.name} className={`rounded-xl ${d.tileBg} px-2 py-2.5`}>
            <div className="flex items-center justify-center gap-1.5 font-semibold text-[#0F172A] tabular-nums">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
              {d.pct.toFixed(0)}%
            </div>
            <div className="mt-0.5 text-[#64748B] tabular-nums">
              {d.name} ({d.value})
            </div>
          </div>
        ))}
      </div>

      <p className="mt-3 text-sm text-[#64748B] tabular-nums">
        {language === 'kn'
          ? `ದಾಖಲಾದ ${tir.total_observations} ಅಳತೆಗಳಲ್ಲಿ ${tir.within_count} ಅಳತೆಗಳು (${mainPct}%) ನಿಮ್ಮ ಗುರಿ ವ್ಯಾಪ್ತಿಯ ಒಳಗಿವೆ (CGM ಅಲ್ಲ, ದಾಖಲಿತ ಅಳತೆಗಳ ಶೇಕಡಾವಾರು).`
          : `${tir.within_count} of ${tir.total_observations} recorded readings (${mainPct}%) are within your configured target range. Calculated from recorded readings, not continuous glucose monitoring.`}
      </p>
    </div>
  );
};
