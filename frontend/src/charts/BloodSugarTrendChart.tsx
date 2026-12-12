import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GlucoseUnit, Language, MatlabSeriesPoint } from '../types/glucosakhi';
import { formatAnalysisNumber } from '../services/storage';

type SmoothingMode = 'moving_avg' | 'savitzky_golay' | 'raw';

interface BloodSugarTrendChartProps {
  series: MatlabSeriesPoint[];
  lowTarget: number | null;
  highTarget: number | null;
  unit: GlucoseUnit;
  language: Language;
  compact?: boolean;
  notesById?: Record<string, string>;
}

function computeSavitzkyGolay(values: number[]): number[] {
  const n = values.length;
  if (n < 5) return values;
  const out = [...values];
  for (let i = 2; i < n - 2; i += 1) {
    const sg =
      (-3 * values[i - 2] +
        12 * values[i - 1] +
        17 * values[i] +
        12 * values[i + 1] +
        -3 * values[i + 2]) /
      35;
    out[i] = Math.round(sg * 10) / 10;
  }
  return out;
}

export const BloodSugarTrendChart: React.FC<BloodSugarTrendChartProps> = ({
  series,
  lowTarget,
  highTarget,
  unit,
  language,
  compact = false,
  notesById = {},
}) => {
  const [smoothing, setSmoothing] = useState<SmoothingMode>('moving_avg');

  const chartData = useMemo(() => {
    if (!series || series.length === 0) return [];
    const formattedValues = series.map((pt) =>
      Number(formatAnalysisNumber(pt.value, unit, unit === 'mmol/L' ? 1 : 0))
    );
    const sgValues = computeSavitzkyGolay(formattedValues);

    return series.map((pt, idx) => ({
      label: `${pt.date} · ${pt.time}`,
      shortDate: pt.date.slice(5),
      value: formattedValues[idx],
      moving_average:
        pt.moving_average !== null
          ? Number(formatAnalysisNumber(pt.moving_average, unit, 1))
          : null,
      savitzky_golay: sgValues[idx],
      context: pt.context,
      notes: notesById[pt.id] || '',
    }));
  }, [notesById, series, unit]);

  if (!series || series.length === 0) {
    return (
      <div className="rounded-2xl bg-[#F8FAFC] p-6 text-center text-sm text-[#64748B]">
        {language === 'kn'
          ? 'ಗ್ರಾಫ್ ತೋರಿಸಲು ಕನಿಷ್ಠ ಒಂದು ವಿಶ್ಲೇಷಿತ ಅಳತೆ ಬೇಕಾಗಿದೆ.'
          : 'No analyzed readings in this window to display.'}
      </div>
    );
  }

  const hasTargets =
    lowTarget !== null && highTarget !== null && Number.isFinite(lowTarget) && Number.isFinite(highTarget);

  const effectiveLow = hasTargets ? lowTarget! : unit === 'mmol/L' ? 3.9 : 70;
  const effectiveHigh = hasTargets ? highTarget! : unit === 'mmol/L' ? 10.0 : 180;

  return (
    <div>
      {!compact && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <span className="inline-block h-3 w-3 rounded-sm border border-[#99F6E4] bg-[#F0FDFA]" />
            <span className="tabular-nums">
              Target Zone ({effectiveLow}–{effectiveHigh} {unit})
            </span>
          </div>

          <div
            className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1"
            role="group"
            aria-label="Curve smoothing mode"
          >
            {(
              [
                { id: 'moving_avg' as SmoothingMode, label: 'Moving Avg' },
                { id: 'savitzky_golay' as SmoothingMode, label: 'Savitzky-Golay' },
                { id: 'raw' as SmoothingMode, label: 'Raw Linear' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSmoothing(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  smoothing === opt.id
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ width: '100%', height: compact ? 230 : 310 }}>
        <ResponsiveContainer>
          <ComposedChart data={chartData} margin={{ top: 12, right: 16, left: -6, bottom: 8 }}>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="shortDate"
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={{ stroke: '#E2E8F0' }}
              tickLine={false}
              minTickGap={22}
            />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              domain={['auto', 'auto']}
              unit={` ${unit}`}
              width={70}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const d = payload[0]?.payload as (typeof chartData)[number] | undefined;
                if (!d) return null;
                return (
                  <div className="max-w-xs rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs shadow-card">
                    <div className="font-bold text-[#0F172A] tabular-nums">
                      {d.value} {unit}
                    </div>
                    <div className="mt-1 font-medium text-[#0F766E]">{d.context}</div>
                    <div className="mt-0.5 text-[#64748B] tabular-nums">{d.label}</div>
                    {d.notes && (
                      <div className="mt-1.5 border-t border-[#F1F5F9] pt-1.5 text-[#475569]">
                        {d.notes}
                      </div>
                    )}
                  </div>
                );
              }}
            />
            <ReferenceArea
              y1={effectiveLow}
              y2={effectiveHigh}
              fill="#F0FDFA"
              fillOpacity={0.95}
              stroke="#99F6E4"
              strokeDasharray="4 4"
            />
            <Line
              type="linear"
              dataKey="value"
              name={language === 'kn' ? 'ದಾಖಲಿತ ಅಳತೆ' : 'Recorded reading'}
              stroke={smoothing === 'raw' ? '#0F766E' : '#CBD5E1'}
              strokeWidth={smoothing === 'raw' ? 2.4 : 1.5}
              dot={{ r: 4.5, fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 1.5 }}
              activeDot={{ r: 6, fill: '#115E59' }}
            />
            {smoothing === 'moving_avg' && (
              <Line
                type="monotone"
                dataKey="moving_average"
                name={language === 'kn' ? 'ಸರಾಸರಿ ಪ್ರವೃತ್ತಿ ರೇಖೆ' : 'Moving average'}
                stroke="#0F766E"
                strokeWidth={2.6}
                dot={false}
                connectNulls
              />
            )}
            {smoothing === 'savitzky_golay' && (
              <Line
                type="monotone"
                dataKey="savitzky_golay"
                name="Savitzky-Golay"
                stroke="#0F766E"
                strokeWidth={2.6}
                dot={false}
                connectNulls
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 text-sm text-[#64748B]">
        {language === 'kn'
          ? 'ಚುಕ್ಕೆಗಳು ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಅಳತೆಗಳನ್ನು ತೋರಿಸುತ್ತವೆ, ರೇಖೆಯು ಪ್ರವೃತ್ತಿಯನ್ನು ತೋರಿಸುತ್ತದೆ ಮತ್ತು ಮೃದುವಾದ ಹಸಿರು ಬ್ಯಾಂಡ್ ನಿಮ್ಮ ಗುರಿ ವ್ಯಾಪ್ತಿಯಾಗಿದೆ.'
          : 'Dots show each recorded reading, the primary teal line shows your selected trend curve, and the shaded teal band marks your target range.'}
      </p>
    </div>
  );
};
