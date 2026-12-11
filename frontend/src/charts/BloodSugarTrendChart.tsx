import React from 'react';
import {
  CartesianGrid,
  Line,
  ComposedChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GlucoseUnit, Language, MatlabSeriesPoint } from '../types/glucosakhi';
import { formatAnalysisNumber } from '../services/storage';

interface BloodSugarTrendChartProps {
  series: MatlabSeriesPoint[];
  lowTarget: number | null;
  highTarget: number | null;
  unit: GlucoseUnit;
  language: Language;
  compact?: boolean;
}

export const BloodSugarTrendChart: React.FC<BloodSugarTrendChartProps> = ({
  series,
  lowTarget,
  highTarget,
  unit,
  language,
  compact = false,
}) => {
  if (!series || series.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E6DFF0] bg-[#F4F0FA]/50 p-6 text-center text-sm text-[#817C89]">
        {language === 'kn'
          ? 'ಗ್ರಾಫ್ ತೋರಿಸಲು ಕನಿಷ್ಠ ಒಂದು ವಿಶ್ಲೇಷಿತ ಅಳತೆ ಬೇಕಾಗಿದೆ.'
          : 'No analyzed readings in this window to display.'}
      </div>
    );
  }

  const chartData = series.map((pt) => ({
    label: `${pt.date.slice(5)} ${pt.time}`,
    shortDate: pt.date.slice(5),
    value: Number(formatAnalysisNumber(pt.value, unit, unit === 'mmol/L' ? 1 : 0)),
    moving_average:
      pt.moving_average !== null
        ? Number(formatAnalysisNumber(pt.moving_average, unit, 1))
        : null,
    context: pt.context,
  }));

  const hasTargets =
    lowTarget !== null && highTarget !== null && Number.isFinite(lowTarget) && Number.isFinite(highTarget);

  return (
    <div>
      <div style={{ width: '100%', height: compact ? 230 : 300 }}>
        <ResponsiveContainer>
          <ComposedChart data={chartData} margin={{ top: 12, right: 16, left: -8, bottom: 8 }}>
            <CartesianGrid stroke="#ECE5F4" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="shortDate"
              tick={{ fill: '#817C89', fontSize: 12 }}
              axisLine={{ stroke: '#DCD0EA' }}
              tickLine={false}
              minTickGap={22}
            />
            <YAxis
              tick={{ fill: '#817C89', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              domain={['auto', 'auto']}
              unit={` ${unit}`}
              width={66}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#DCD0EA',
                borderRadius: '12px',
                fontSize: '13px',
                color: '#292536',
              }}
            />
            {hasTargets && (
              <ReferenceArea
                y1={lowTarget!}
                y2={highTarget!}
                fill="#F4F0FA"
                fillOpacity={0.95}
                stroke="#DCD0EA"
                strokeDasharray="4 4"
              />
            )}
            <Line
              type="monotone"
              dataKey="value"
              name={language === 'kn' ? 'ದಾಖಲಿತ ಅಳತೆ' : 'Recorded reading'}
              stroke="#DCD0EA"
              strokeWidth={1.5}
              dot={{ r: 4.5, fill: '#514568', stroke: '#FFFFFF', strokeWidth: 1.5 }}
              activeDot={{ r: 6, fill: '#514568' }}
            />
            <Line
              type="monotone"
              dataKey="moving_average"
              name={language === 'kn' ? 'ಸರಾಸರಿ ಪ್ರವೃತ್ತಿ ರೇಖೆ' : 'Moving average'}
              stroke="#2E7D8C"
              strokeWidth={2.6}
              dot={false}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 text-sm text-[#817C89]">
        {language === 'kn'
          ? 'ಚುಕ್ಕೆಗಳು ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಅಳತೆಗಳನ್ನು ತೋರಿಸುತ್ತವೆ, ನೀಲಿ ರೇಖೆಯು ಸರಾಸರಿ ಪ್ರವೃತ್ತಿಯನ್ನು ತೋರಿಸುತ್ತದೆ ಮತ್ತು ಮೃದುವಾದ ಬ್ಯಾಂಡ್ ನಿಮ್ಮ ಗುರಿ ವ್ಯಾಪ್ತಿಯಾಗಿದೆ.'
          : 'Purple dots show each recorded reading, the smooth teal line shows the reading-based moving average, and the shaded band marks your configured target range.'}
      </p>
    </div>
  );
};
