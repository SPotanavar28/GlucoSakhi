export type Language = 'en' | 'kn';
export type AppMode = 'simple' | 'detailed';
export type GlucoseUnit = 'mg/dL' | 'mmol/L';
export type TextSize = 'normal' | 'large';
export type PeriodDays = 7 | 14 | 30 | 90;
export type PageId =
  | 'welcome'
  | 'dashboard'
  | 'add'
  | 'readings'
  | 'analysis'
  | 'reports'
  | 'settings';

export type ReadingContext =
  | 'Fasting'
  | 'Before Meal'
  | '1-Hour After Meal'
  | '2-Hour After Meal'
  | 'Other';

export interface GlucoseReading {
  id: string;
  glucose_mgdl: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  context: ReadingContext;
  notes: string;
  timestamp: number; // UTC POSIX seconds
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  onboarded: boolean;
  displayName: string;
  age: string;
  unit: GlucoseUnit;
  targetLowMgdl: number | null;
  targetHighMgdl: number | null;
  language: Language;
  mode: AppMode;
  textSize: TextSize;
  voiceEnabled: boolean;
  voiceRate: number;
  stableThresholdMgdlPerDay: number;
}

export interface MatlabDescriptiveStats {
  count: number;
  mean: number | null;
  median: number | null;
  variance: number | null;
  std_dev: number | null;
  min: number | null;
  max: number | null;
  window_days?: number | string;
  status: string;
  notes?: string;
}

export interface MatlabLinearTrend {
  slope: number | null;
  intercept: number | null;
  predicted_values: number[];
  elapsed_days: number[];
  sorted_timestamps: number[];
  r_squared: number | null;
  classification: 'Increasing' | 'Decreasing' | 'Stable' | 'Insufficient Data';
  stable_threshold: number;
  slope_unit: string;
  count: number;
  status: string;
  summary_message: string;
  disclaimer: string;
}

export interface MatlabContextCategory extends MatlabDescriptiveStats {
  category: string;
  min_observations: number;
}

export interface MatlabContextSummary {
  min_observations: number;
  fasting: MatlabContextCategory;
  before_meal: MatlabContextCategory;
  after_meal: MatlabContextCategory;
  other: MatlabContextCategory;
}

export interface MatlabTimeInRange {
  within_count: number;
  above_count: number;
  below_count: number;
  within_pct: number | null;
  above_pct: number | null;
  below_pct: number | null;
  total_observations: number;
  low_target: number | null;
  high_target: number | null;
  status: string;
  label: string;
}

export interface MatlabDailySummaryEntry {
  date: string;
  day_label: string;
  average: number;
  count: number;
}

export interface MatlabSeriesPoint {
  id: string;
  timestamp: number;
  date: string;
  time: string;
  value: number;
  moving_average: number | null;
  trend_predicted: number | null;
  context: string;
}

export interface MatlabLatestReading {
  id: string;
  value: number | null;
  timestamp: number | null;
  date: string;
  time: string;
  context: string;
  target_status: 'within' | 'above' | 'below' | 'unconfigured' | 'empty';
}

export interface MatlabDataValidation {
  raw_record_count: number;
  valid_record_count: number;
  invalid_record_count: number;
  window_record_count: number;
  date_range_start: string;
  date_range_end: string;
  status: string;
  warnings: string[];
}

export interface MatlabAnalysisResult {
  schema_version?: string;
  engine: 'Python' | 'MATLAB';
  engine_label?: string;
  python_version?: string | null;
  matlab_version: string | null;
  execution_mode:
    | 'python_analysis_engine'
    | 'live_matlab_engine'
    | 'matlab_batch_cli'
    | 'matlab_batch_import'
    | 'matlab_online_batch';
  generated_at_utc: string;
  unit: GlucoseUnit;
  period_days: number | string;
  total_valid_records: number;
  window_record_count: number;
  data_validation?: MatlabDataValidation;
  latest_reading: MatlabLatestReading;
  descriptive_stats: MatlabDescriptiveStats;
  multi_window_stats?: {
    days_7: MatlabDescriptiveStats;
    days_14: MatlabDescriptiveStats;
    days_30: MatlabDescriptiveStats;
    days_90: MatlabDescriptiveStats;
    all_time: MatlabDescriptiveStats;
  };
  moving_average: {
    window_size: number;
    count: number;
    status: string;
    method_description: string;
  };
  linear_trend: MatlabLinearTrend;
  context_summary: MatlabContextSummary;
  time_in_range: MatlabTimeInRange;
  daily_summary: MatlabDailySummaryEntry[];
  series: MatlabSeriesPoint[];
  plot?: {
    created: boolean;
    output_path: string;
    message: string;
  };
  plot_url?: string;
  imported_source?: string;
}

export interface MatlabHealthStatus {
  matlab_installed?: boolean;
  matlab_install_path?: string | null;
  matlab_executable_path?: string | null;
  matlab_dir: string;
  matlab_scripts_present: boolean;
  matlab_engine_installed: boolean;
  engine_connected: boolean;
  matlab_cli_available: boolean;
  matlab_cli_path: string | null;
  matlab_online_available?: boolean;
  matlab_online_connected_to_backend?: boolean;
  matlab_online_url?: string;
  execution_method?: string;
  matlab_version?: string | null;
  last_connection_error?: string | null;
  execution_mode_available: 'live_matlab_engine' | 'matlab_batch_cli' | 'unavailable';
  batch_command_template?: string;
  setup_instructions: string[];
}

export interface AnalysisEnvelope {
  analysis_id: string;
  engine?: 'Python' | 'MATLAB';
  execution_mode:
    | 'python_analysis_engine'
    | 'live_matlab_engine'
    | 'matlab_batch_cli'
    | 'matlab_batch_import'
    | 'matlab_online_batch';
  engine_label?: string;
  created_at: string;
  result: MatlabAnalysisResult;
}

export interface MatlabUnavailableInfo {
  code: 'MATLAB_UNAVAILABLE' | 'BACKEND_OFFLINE';
  message: string;
  diagnostics?: MatlabHealthStatus;
  batch_instructions?: string;
}
