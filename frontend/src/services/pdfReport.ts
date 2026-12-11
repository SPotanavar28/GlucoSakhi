import { jsPDF } from 'jspdf';
import { MatlabAnalysisResult, UserSettings } from '../types/glucosakhi';
import { formatAnalysisNumber } from './storage';

function drawTrendChartInPdf(
  doc: jsPDF,
  analysis: MatlabAnalysisResult,
  left: number,
  top: number,
  width: number,
  height: number
): number {
  const unit = analysis.unit;
  const series = analysis.series || [];

  doc.setFontSize(13);
  doc.setTextColor(81, 69, 104);
  doc.text('2. Blood Sugar Trend Chart (Series & Moving Average)', left, top);

  const boxY = top + 12;
  doc.setFillColor(255, 252, 248);
  doc.setDrawColor(220, 208, 234);
  doc.roundedRect(left, boxY, width, height, 6, 6, 'FD');

  if (series.length === 0) {
    doc.setFontSize(10);
    doc.setTextColor(129, 124, 137);
    doc.text('No recorded readings in the selected period to plot.', left + 16, boxY + height / 2);
    return boxY + height + 18;
  }

  const padLeft = 44;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const plotX = left + padLeft;
  const plotY = boxY + padTop;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const vals = series.map((p) => p.value);
  const maVals = series
    .map((p) => p.moving_average)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));

  const lowT = analysis.time_in_range?.low_target;
  const highT = analysis.time_in_range?.high_target;
  const hasTargets =
    lowT !== null &&
    lowT !== undefined &&
    highT !== null &&
    highT !== undefined &&
    Number.isFinite(lowT) &&
    Number.isFinite(highT) &&
    lowT < highT;

  const allY = [...vals, ...maVals, ...(hasTargets ? [lowT!, highT!] : [])];
  let minY = Math.min(...allY);
  let maxY = Math.max(...allY);
  if (Math.abs(maxY - minY) < 1e-6) {
    minY = Math.max(0, minY - 10);
    maxY = maxY + 10;
  } else {
    const pad = (maxY - minY) * 0.12;
    minY = Math.max(0, minY - pad);
    maxY = maxY + pad;
  }

  const toY = (val: number) => plotY + plotH - ((val - minY) / (maxY - minY)) * plotH;
  const toX = (idx: number) =>
    series.length === 1 ? plotX + plotW / 2 : plotX + (idx / (series.length - 1)) * plotW;

  // Shaded target range band
  if (hasTargets) {
    const yHigh = toY(highT!);
    const yLow = toY(lowT!);
    doc.setFillColor(244, 240, 250);
    doc.rect(plotX, yHigh, plotW, Math.max(1, yLow - yHigh), 'F');
  }

  // Axes
  doc.setDrawColor(220, 208, 234);
  doc.line(plotX, plotY, plotX, plotY + plotH);
  doc.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH);

  // Y labels
  doc.setFontSize(8.5);
  doc.setTextColor(129, 124, 137);
  doc.text(`${formatAnalysisNumber(maxY, unit, 0)}`, left + 6, plotY + 6);
  doc.text(`${formatAnalysisNumber(minY, unit, 0)}`, left + 6, plotY + plotH);

  // X date labels
  const firstDate = series[0].date;
  const lastDate = series[series.length - 1].date;
  doc.text(firstDate, plotX, boxY + height - 8);
  if (lastDate !== firstDate) {
    doc.text(lastDate, plotX + plotW - 48, boxY + height - 8);
  }

  // Moving average polyline (MATLAB-computed)
  doc.setDrawColor(46, 125, 140); // #2E7D8C
  doc.setLineWidth(1.6);
  for (let i = 1; i < series.length; i++) {
    const prevMa = series[i - 1].moving_average;
    const currMa = series[i].moving_average;
    if (
      prevMa !== null &&
      prevMa !== undefined &&
      currMa !== null &&
      currMa !== undefined &&
      Number.isFinite(prevMa) &&
      Number.isFinite(currMa)
    ) {
      doc.line(toX(i - 1), toY(prevMa), toX(i), toY(currMa));
    }
  }
  doc.setLineWidth(0.75);

  // Individual readings as dots
  doc.setFillColor(81, 69, 104); // #514568
  for (let i = 0; i < series.length; i++) {
    doc.circle(toX(i), toY(series[i].value), 2.8, 'F');
  }

  // Compact legend
  doc.setFontSize(8.5);
  doc.setTextColor(81, 69, 104);
  doc.text('• Readings   — Moving Average   [Shaded] Target Range', plotX, boxY + 12);

  return boxY + height + 20;
}

export function downloadMatlabPdfReport(
  analysis: MatlabAnalysisResult,
  settings: UserSettings,
  periodDays: number | string,
  totalStoredReadings?: number
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const unit = analysis.unit || settings.unit;
  const left = 48;
  const maxWidth = 500;

  // Header band
  doc.setFillColor(81, 69, 104); // #514568 Deep muted lavender
  doc.rect(0, 0, 595, 84, 'F');
  doc.setTextColor(255, 252, 248);
  doc.setFontSize(20);
  doc.text('GlucoSakhi — Analytical Glucose Report', left, 38);
  doc.setFontSize(10);
  doc.text('A Little Care, A Better Understanding.', left, 58);

  let y = 110;
  doc.setTextColor(41, 37, 54);
  doc.setFontSize(10.5);

  const series = analysis.series || [];
  const dateRangeText =
    series.length > 0
      ? `Last ${periodDays} days (${series[0].date} to ${series[series.length - 1].date})`
      : `Last ${periodDays} days`;

  const totalCount = totalStoredReadings ?? analysis.total_valid_records;

  const engineDescription =
    analysis.engine === 'Python'
      ? `Python analysis engine (v${analysis.python_version || ''}, MATLAB-equivalent algorithms)`
      : `MATLAB ${analysis.matlab_version || ''} (${analysis.execution_mode})`;

  const metaLines = [
    `Name: ${settings.displayName || 'Personal User'}${settings.age ? `   |   Age: ${settings.age}` : ''}`,
    `Selected Date Range: ${dateRangeText}   |   Measurement Unit: ${unit}`,
    `Total Readings: ${totalCount} stored (${analysis.window_record_count} in selected period)`,
    `Computation Engine: ${engineDescription}`,
    `Generated: ${new Date().toLocaleString()}`,
  ];
  for (const line of metaLines) {
    doc.text(line, left, y);
    y += 16;
  }

  y += 6;
  doc.setDrawColor(220, 208, 234);
  doc.line(left, y, left + maxWidth, y);
  y += 22;

  // Section 1: Descriptive Statistics
  doc.setFontSize(13);
  doc.setTextColor(81, 69, 104);
  doc.text(`1. Descriptive Statistics (${analysis.engine} Engine)`, left, y);
  y += 18;
  doc.setFontSize(10.5);
  doc.setTextColor(41, 37, 54);

  const st = analysis.descriptive_stats;
  const fmtOrMissing = (val: number | null | undefined) =>
    val === null || val === undefined || Number.isNaN(val)
      ? 'Not available'
      : `${formatAnalysisNumber(val, unit)} ${unit}`;

  const statLines = [
    `Observations: ${st.count}   |   Mean: ${fmtOrMissing(st.mean)}   |   Median: ${fmtOrMissing(st.median)}`,
    `Sample Variance (N-1): ${st.variance === null || st.variance === undefined ? 'Not available' : formatAnalysisNumber(st.variance, unit)}   |   Std. Deviation: ${fmtOrMissing(st.std_dev)}`,
    `Minimum: ${fmtOrMissing(st.min)}   |   Maximum: ${fmtOrMissing(st.max)}`,
  ];
  for (const line of statLines) {
    doc.text(line, left, y);
    y += 17;
  }

  y += 10;
  // Section 2: Glucose Trend Chart
  y = drawTrendChartInPdf(doc, analysis, left, y, maxWidth, 145);

  // Section 3: Target Range Distribution
  doc.setFontSize(13);
  doc.setTextColor(81, 69, 104);
  doc.text('3. Target Range Distribution (Recorded SMBG Readings)', left, y);
  y += 18;
  doc.setFontSize(10.5);
  doc.setTextColor(41, 37, 54);

  const tir = analysis.time_in_range;
  if (tir.status === 'ok') {
    doc.text(
      `Configured Target: ${formatAnalysisNumber(tir.low_target, unit)} – ${formatAnalysisNumber(tir.high_target, unit)} ${unit}`,
      left,
      y
    );
    y += 17;
    doc.text(
      `Within Target: ${tir.within_pct !== null && tir.within_pct !== undefined ? tir.within_pct.toFixed(1) : '—'}% (${tir.within_count})   |   Above: ${tir.above_pct !== null && tir.above_pct !== undefined ? tir.above_pct.toFixed(1) : '—'}% (${tir.above_count})   |   Below: ${tir.below_pct !== null && tir.below_pct !== undefined ? tir.below_pct.toFixed(1) : '—'}% (${tir.below_count})`,
      left,
      y
    );
    y += 17;
  } else {
    doc.text('Target range not configured or no readings in period.', left, y);
    y += 17;
  }

  y += 10;
  // Section 4: Linear Trend Analysis
  doc.setFontSize(13);
  doc.setTextColor(81, 69, 104);
  doc.text('4. Linear Trend Analysis (OLS Regression)', left, y);
  y += 18;
  doc.setFontSize(10.5);
  doc.setTextColor(41, 37, 54);

  const tr = analysis.linear_trend;
  doc.text(`Classification: ${tr.classification}   —   ${tr.summary_message}`, left, y);
  y += 17;
  if (tr.status === 'ok' && tr.slope !== null && tr.slope !== undefined) {
    doc.text(
      `Slope: ${tr.slope.toFixed(3)} ${tr.slope_unit}   |   R-squared: ${tr.r_squared !== null && tr.r_squared !== undefined ? tr.r_squared.toFixed(3) : '—'}`,
      left,
      y
    );
    y += 17;
  }

  y += 10;
  // Section 5: Meal-Context Summary
  doc.setFontSize(13);
  doc.setTextColor(81, 69, 104);
  doc.text('5. Meal-Context Summary (Minimum 3 observations)', left, y);
  y += 18;
  doc.setFontSize(10.5);
  doc.setTextColor(41, 37, 54);

  const cs = analysis.context_summary;
  const ctxList = [cs.fasting, cs.before_meal, cs.after_meal, cs.other];
  for (const c of ctxList) {
    const valStr =
      c.status === 'ok'
        ? `Mean ${formatAnalysisNumber(c.mean, unit)} ${unit} (n=${c.count})`
        : `Insufficient data (n=${c.count})`;
    doc.text(`• ${c.category}: ${valStr}`, left, y);
    y += 16;
  }

  y += 14;
  doc.setFillColor(244, 240, 250);
  doc.roundedRect(left, y, maxWidth, 54, 8, 8, 'F');
  doc.setFontSize(9);
  doc.setTextColor(81, 69, 104);
  const disclaimerLines = doc.splitTextToSize(
    'Disclaimer: This report is generated for informational personal tracking only and does not constitute medical advice, diagnosis, or treatment. Always consult a qualified healthcare professional regarding your target ranges and diabetes care.',
    maxWidth - 20
  );
  doc.text(disclaimerLines, left + 10, y + 18);

  doc.save(`GlucoSakhi_Report_${periodDays}d.pdf`);
}
