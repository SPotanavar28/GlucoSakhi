import React from 'react';
import { AlertCircle, CheckCircle2, Cpu, RefreshCw } from 'lucide-react';
import {
  AnalysisEnvelope,
  Language,
  MatlabHealthStatus,
  MatlabUnavailableInfo,
  PeriodDays,
  UserSettings,
} from '../types/glucosakhi';

interface MatlabStatusBannerProps {
  language: Language;
  settings: UserSettings;
  periodDays: PeriodDays;
  readingsCount: number;
  analysis: AnalysisEnvelope | null;
  matlabError: MatlabUnavailableInfo | null;
  importError: string | null;
  healthStatus?: MatlabHealthStatus;
  loading: boolean;
  onRunLiveMatlab: () => void;
  onExportCsvForMatlab?: () => void;
  onImportBatchJson?: (file: File) => void;
  compact?: boolean;
}

export const MatlabStatusBanner: React.FC<MatlabStatusBannerProps> = ({
  language,
  periodDays,
  readingsCount,
  analysis,
  matlabError,
  importError,
  loading,
  onRunLiveMatlab,
  compact = false,
}) => {
  if (analysis && !matlabError) {
    const isPython = analysis.result.engine === 'Python';
    const engineTitle = isPython
      ? language === 'kn'
        ? 'Python ವಿಶ್ಲೇಷಣಾ ಎಂಜಿನ್ (MATLAB ಅಲ್ಗಾರಿದಮ್‌ಗಳ ಆಧಾರಿತ)'
        : 'Python analysis engine – using mathematical methods corresponding to the MATLAB project algorithms.'
      : `MATLAB ${analysis.result.matlab_version || ''} (${analysis.execution_mode})`;

    const validationWarnings = analysis.result.data_validation?.warnings || [];

    return (
      <div className="gs-card border-[#DCD0EA] bg-[#F4F0FA]/70 px-4 py-3.5 sm:px-5 space-y-2.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2E7D8C]" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-[#292536]">{engineTitle}</span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#514568] border border-[#DCD0EA]">
                  {isPython
                    ? `Python ${analysis.result.python_version || ''}`.trim()
                    : `MATLAB ${analysis.result.matlab_version || ''}`.trim()}
                </span>
              </div>
              {!compact && (
                <p className="mt-1 text-xs text-[#817C89]">
                  Period: <strong>{analysis.result.period_days} days</strong> · Records Analyzed:{' '}
                  <strong>{analysis.result.window_record_count}</strong> · Updated:{' '}
                  {new Date(analysis.created_at).toLocaleString()}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onRunLiveMatlab}
            disabled={loading || readingsCount === 0}
            className="gs-btn-secondary inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{language === 'kn' ? 'ವಿಶ್ಲೇಷಣೆ ನವೀಕರಿಸಿ' : 'Run Analysis'}</span>
          </button>
        </div>

        {validationWarnings.length > 0 && !compact && (
          <div className="rounded-xl border border-[#E6DFF0] bg-white/85 px-3.5 py-2 text-xs text-[#817C89]">
            {validationWarnings.map((w, idx) => (
              <div key={idx}>• {w}</div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="gs-card border-[#DCD0EA] bg-[#F4F0FA]/60 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {matlabError ? (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#A6651A]" />
          ) : (
            <Cpu className="mt-0.5 h-5 w-5 shrink-0 text-[#514568]" />
          )}
          <div>
            <h3 className="text-sm font-bold text-[#292536]">
              {matlabError?.code === 'BACKEND_OFFLINE'
                ? 'Backend Analysis Service Offline'
                : 'Python analysis engine – using mathematical methods corresponding to the MATLAB project algorithms.'}
            </h3>
            <p className="mt-1 text-xs text-[#817C89]">
              {matlabError?.message ||
                importError ||
                (readingsCount === 0
                  ? 'Add at least one glucose reading to generate automatic statistical analysis and charts.'
                  : `Ready to analyze ${readingsCount} reading(s) across the ${periodDays}-day period.`)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRunLiveMatlab}
          disabled={loading || readingsCount === 0}
          className="gs-btn-primary inline-flex shrink-0 items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Run Analysis</span>
        </button>
      </div>
    </div>
  );
};
