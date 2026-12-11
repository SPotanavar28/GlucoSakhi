function results = run_analysis_pipeline(input_source, config_json_or_struct, output_json_path, plot_output_path)
% RUN_ANALYSIS_PIPELINE Coordinate all GlucoSakhi MATLAB analytical modules.
%
%   results = run_analysis_pipeline(input_source)
%   results = run_analysis_pipeline(input_source, config_json_or_struct, output_json_path, plot_output_path)
%
%   1. Reads patient records (from JSON file path, CSV file path, or MATLAB struct array/table).
%   2. Validates and sorts records chronologically.
%   3. Filters by requested period (7, 14, 30, 90 days, or all) and also
%      computes multi-window descriptive summaries (7, 14, 30, 90 days).
%   4. Runs descriptive_stats, moving_average, linear_trend, context_summary,
%      time_in_range, and daily average aggregation (for Weekly Summary chart).
%   5. Optionally renders plot_glucose_timeseries to plot_output_path.
%   6. Encodes analytical results to JSON (and writes output_json_path if provided).

    if nargin < 2 || isempty(config_json_or_struct)
        cfg = struct();
    elseif isnumeric(config_json_or_struct) && isscalar(config_json_or_struct)
        cfg = struct('period_days', double(config_json_or_struct));
    elseif ischar(config_json_or_struct) || isstring(config_json_or_struct)
        cfg_str = strtrim(char(config_json_or_struct));
        if isfile(cfg_str)
            cfg = jsondecode(fileread(cfg_str));
        elseif startsWith(cfg_str, '{')
            cfg = jsondecode(cfg_str);
        else
            cfg = struct();
        end
    elseif isstruct(config_json_or_struct)
        cfg = config_json_or_struct;
    else
        cfg = struct();
    end

    if nargin < 3
        if nargin >= 1 && (ischar(input_source) || isstring(input_source))
            output_json_path = 'matlab_result.json';
        else
            output_json_path = '';
        end
    end
    if nargin < 4
        plot_output_path = '';
    end

    % Configuration defaults
    period_days = get_cfg_field(cfg, 'period_days', 30);
    if ischar(period_days) || isstring(period_days)
        if strcmpi(char(period_days), 'all')
            period_days = Inf;
        else
            period_days = str2double(period_days);
        end
    end
    if isempty(period_days) || isnan(period_days)
        period_days = 30;
    end

    ma_window = get_cfg_field(cfg, 'moving_average_window', 3);
    stable_threshold = get_cfg_field(cfg, 'stable_threshold', 0.5);
    low_target = get_cfg_field(cfg, 'low_target', NaN);
    high_target = get_cfg_field(cfg, 'high_target', NaN);
    unit_label = char(get_cfg_field(cfg, 'unit', 'mg/dL'));
    execution_mode = char(get_cfg_field(cfg, 'execution_mode', 'matlab_online_batch'));

    % 1. Load records from input_source (JSON file, CSV file, or struct)
    [raw_vals, raw_ts, raw_ctx, raw_ids, raw_dates, raw_times] = load_records(input_source);

    % 2. Validate & sort chronologically
    valid_mask = ~isnan(raw_vals) & isfinite(raw_vals) & (raw_vals > 0) & ...
                 ~isnan(raw_ts) & isfinite(raw_ts);

    all_vals = raw_vals(valid_mask);
    all_ts = raw_ts(valid_mask);
    all_ctx = raw_ctx(valid_mask);
    all_ids = raw_ids(valid_mask);
    all_dates = raw_dates(valid_mask);
    all_times = raw_times(valid_mask);

    % Convert canonical mg/dL inputs inside MATLAB when user requests mmol/L output
    if strcmpi(strtrim(unit_label), 'mmol/L')
        conv_factor = 18.0182;
        all_vals = all_vals / conv_factor;
        if isfinite(low_target)
            low_target = low_target / conv_factor;
        end
        if isfinite(high_target)
            high_target = high_target / conv_factor;
        end
        stable_threshold = stable_threshold / conv_factor;
        unit_label = 'mmol/L';
    else
        unit_label = 'mg/dL';
    end

    [all_ts, sort_idx] = sort(all_ts, 'ascend');
    all_vals = all_vals(sort_idx);
    all_ctx = all_ctx(sort_idx);
    all_ids = all_ids(sort_idx);
    all_dates = all_dates(sort_idx);
    all_times = all_times(sort_idx);

    % Multi-window descriptive statistics anchored on latest reading timestamp
    if ~isempty(all_ts)
        ref_ts = max(all_ts);
    else
        ref_ts = NaN;
    end

    multi_windows = struct();
    multi_windows.days_7 = descriptive_stats(all_vals, all_ts, 7, ref_ts);
    multi_windows.days_14 = descriptive_stats(all_vals, all_ts, 14, ref_ts);
    multi_windows.days_30 = descriptive_stats(all_vals, all_ts, 30, ref_ts);
    multi_windows.days_90 = descriptive_stats(all_vals, all_ts, 90, ref_ts);
    multi_windows.all_time = descriptive_stats(all_vals, all_ts, Inf, ref_ts);

    % Filter active analysis window
    if ~isempty(all_ts) && isfinite(period_days) && period_days > 0
        cutoff_ts = ref_ts - (double(period_days) * 86400.0);
        win_mask = (all_ts >= cutoff_ts) & (all_ts <= ref_ts);
    else
        win_mask = true(size(all_ts));
    end

    vals = all_vals(win_mask);
    ts = all_ts(win_mask);
    ctx = all_ctx(win_mask);
    ids = all_ids(win_mask);
    dates = all_dates(win_mask);
    times = all_times(win_mask);

    % 3-7. Run core MATLAB analytical modules
    stats = descriptive_stats(vals, ts, Inf);
    ma = moving_average(vals, ts, ma_window);
    trend = linear_trend(vals, ts, stable_threshold);
    if strcmpi(unit_label, 'mmol/L')
        trend.slope_unit = 'mmol/L per day';
    end
    ctx_stats = context_summary(vals, ctx, 3);
    tir = time_in_range(vals, low_target, high_target);
    daily_summary = compute_daily_summary(ts, vals, dates, 7);

    % Latest reading summary (chronologically last reading across all valid records)
    if ~isempty(all_vals)
        latest = struct();
        latest.id = all_ids{end};
        latest.value = all_vals(end);
        latest.timestamp = all_ts(end);
        latest.date = all_dates{end};
        latest.time = all_times{end};
        latest.context = all_ctx{end};
        if isfinite(low_target) && isfinite(high_target) && low_target < high_target
            if latest.value < low_target
                latest.target_status = 'below';
            elseif latest.value > high_target
                latest.target_status = 'above';
            else
                latest.target_status = 'within';
            end
        else
            latest.target_status = 'unconfigured';
        end
    else
        latest = struct('id', '', 'value', NaN, 'timestamp', NaN, ...
            'date', '', 'time', '', 'context', '', 'target_status', 'empty');
    end

    % 8. Optional MATLAB figure export
    if ~isempty(plot_output_path) && ~isempty(vals)
        plot_info = plot_glucose_timeseries(ma.sorted_timestamps, ma.sorted_values, ...
            ma.smoothed_values, low_target, high_target, plot_output_path, unit_label);
    else
        plot_info = struct('created', false, 'output_path', '', 'message', 'No plot requested or empty data.');
    end

    % Build structured output for JSON serialization
    series_points = cell(numel(vals), 1);
    for i = 1:numel(vals)
        pt = struct();
        pt.id = ids{i};
        pt.timestamp = ts(i);
        pt.date = dates{i};
        pt.time = times{i};
        pt.value = vals(i);
        pt.moving_average = ma.smoothed_values(i);
        if strcmp(trend.status, 'ok') && numel(trend.predicted_values) == numel(vals)
            pt.trend_predicted = trend.predicted_values(i);
        else
            pt.trend_predicted = NaN;
        end
        pt.context = ctx{i};
        series_points{i} = pt;
    end

    % Data validation summary
    raw_count = numel(raw_vals);
    valid_count = numel(all_vals);
    invalid_count = max(0, raw_count - valid_count);
    val_warnings = {};
    if invalid_count > 0
        val_warnings{end+1} = sprintf('%d invalid record(s) with missing glucose or malformed date/time were excluded.', invalid_count);
    end
    if isempty(vals)
        val_warnings{end+1} = 'No valid readings found inside the selected analysis period.';
        val_status = 'empty';
    elseif numel(vals) < 2
        val_warnings{end+1} = 'Only 1 reading in period; variance, standard deviation, and linear trend require at least 2 readings.';
        val_status = 'insufficient_for_trend';
    else
        val_status = 'ok';
    end
    if ~isfinite(low_target) || ~isfinite(high_target) || low_target >= high_target
        val_warnings{end+1} = 'Clinician target range not configured; Time-in-Range percentages omitted.';
    end

    validation_info = struct();
    validation_info.raw_record_count = raw_count;
    validation_info.valid_record_count = valid_count;
    validation_info.invalid_record_count = invalid_count;
    validation_info.window_record_count = numel(vals);
    if ~isempty(dates)
        validation_info.date_range_start = dates{1};
        validation_info.date_range_end = dates{end};
    else
        validation_info.date_range_start = '';
        validation_info.date_range_end = '';
    end
    validation_info.status = val_status;
    validation_info.warnings = val_warnings;

    results = struct();
    results.schema_version = '1.0.0';
    results.engine = 'MATLAB';
    results.matlab_version = version;
    results.execution_mode = execution_mode;
    results.generated_at_utc = char(datetime('now', 'TimeZone', 'UTC', 'Format', 'yyyy-MM-dd''T''HH:mm:ss''Z'''));
    results.unit = unit_label;
    if isfinite(period_days)
        results.period_days = double(period_days);
    else
        results.period_days = 'all';
    end
    results.total_valid_records = numel(all_vals);
    results.window_record_count = numel(vals);
    results.data_validation = validation_info;
    results.latest_reading = latest;
    results.descriptive_stats = stats;
    results.multi_window_stats = multi_windows;
    results.moving_average = struct( ...
        'window_size', ma.window_size, ...
        'count', ma.count, ...
        'status', ma.status, ...
        'method_description', ma.method_description ...
    );
    results.linear_trend = trend;
    results.context_summary = ctx_stats;
    results.time_in_range = tir;
    results.daily_summary = daily_summary;
    results.series = series_points;
    results.plot = plot_info;

    % 9-10. Encode to JSON and optionally write to file
    if ~isempty(output_json_path)
        [out_dir, ~, ~] = fileparts(char(output_json_path));
        if ~isempty(out_dir) && ~exist(out_dir, 'dir')
            mkdir(out_dir);
        end
        json_text = jsonencode(results);
        fid = fopen(char(output_json_path), 'w', 'n', 'UTF-8');
        if fid == -1
            error('run_analysis_pipeline:FileWriteError', ...
                'Could not open output JSON file for writing: %s', char(output_json_path));
        end
        cleanupFile = onCleanup(@() fclose(fid));
        fwrite(fid, json_text, 'char');
    end
end

function val = get_cfg_field(cfg, name, default_val)
    if isstruct(cfg) && isfield(cfg, name) && ~isempty(cfg.(name))
        val = cfg.(name);
    else
        val = default_val;
    end
end

function daily = compute_daily_summary(ts, vals, dates, max_days)
% Compute daily mean glucose using MATLAB array grouping (for Weekly Summary bar chart).
    if isempty(ts) || isempty(vals)
        daily = {};
        return;
    end
    [unique_dates, ~, group_idx] = unique(dates, 'stable');
    n_days = numel(unique_dates);
    start_idx = max(1, n_days - max_days + 1);
    selected_indices = start_idx:n_days;

    daily = cell(numel(selected_indices), 1);
    for k = 1:numel(selected_indices)
        g = selected_indices(k);
        mask = (group_idx == g);
        day_vals = vals(mask);
        dt = datetime(unique_dates{g}, 'InputFormat', 'yyyy-MM-dd');
        entry = struct();
        entry.date = unique_dates{g};
        entry.day_label = char(datetime(dt, 'Format', 'EEE dd'));
        entry.average = mean(day_vals);
        entry.count = numel(day_vals);
        daily{k} = entry;
    end
end

function [vals, ts, ctx, ids, dates, times] = load_records(input_source)
    vals = [];
    ts = [];
    ctx = {};
    ids = {};
    dates = {};
    times = {};

    if isempty(input_source)
        return;
    end

    if (ischar(input_source) || isstring(input_source))
        filepath = char(input_source);
        if ~isfile(filepath)
            error('run_analysis_pipeline:FileNotFound', ...
                'Input CSV/JSON file not found: %s', filepath);
        end
        [~, ~, ext] = fileparts(filepath);
        if strcmpi(ext, '.csv')
            opts = detectImportOptions(filepath, 'VariableNamingRule', 'preserve');
            text_cols = {'id', 'date', 'time', 'context', 'reading_context', 'notes'};
            for c = 1:numel(text_cols)
                if any(strcmp(opts.VariableNames, text_cols{c}))
                    opts = setvartype(opts, text_cols{c}, 'string');
                end
            end
            tbl = readtable(filepath, opts);
            records = table2struct(tbl);
        else
            decoded = jsondecode(fileread(filepath));
            if isstruct(decoded) && isfield(decoded, 'readings')
                records = decoded.readings;
            else
                records = decoded;
            end
        end
    elseif isstruct(input_source)
        records = input_source;
    else
        return;
    end

    if isempty(records)
        return;
    end

    n = numel(records);
    vals = NaN(n, 1);
    ts = NaN(n, 1);
    ctx = cell(n, 1);
    ids = cell(n, 1);
    dates = cell(n, 1);
    times = cell(n, 1);

    for i = 1:n
        rec = records(i);
        vals(i) = extract_numeric(rec, {'glucose_mgdl', 'glucose', 'value'});
        d_str = extract_string(rec, {'date'}, '');
        t_str = extract_string(rec, {'time'}, '00:00');
        ts_val = extract_numeric(rec, {'timestamp', 'posix_timestamp'});

        if isnan(ts_val) && ~isempty(d_str)
            try
                dt = datetime([d_str ' ' t_str], 'InputFormat', 'yyyy-MM-dd HH:mm', 'TimeZone', 'UTC');
                ts_val = posixtime(dt);
            catch
                try
                    dt = datetime(d_str, 'InputFormat', 'yyyy-MM-dd', 'TimeZone', 'UTC');
                    ts_val = posixtime(dt);
                catch
                    ts_val = NaN;
                end
            end
        elseif ~isnan(ts_val) && isempty(d_str)
            dt = datetime(ts_val, 'ConvertFrom', 'posixtime', 'TimeZone', 'UTC');
            d_str = char(datetime(dt, 'Format', 'yyyy-MM-dd'));
            t_str = char(datetime(dt, 'Format', 'HH:mm'));
        end

        ts(i) = ts_val;
        dates{i} = d_str;
        times{i} = t_str;
        ctx{i} = extract_string(rec, {'context', 'reading_context'}, 'Other');
        ids{i} = extract_string(rec, {'id'}, sprintf('r_%d', i));
    end
end

function out = extract_numeric(rec, field_names)
    out = NaN;
    for k = 1:numel(field_names)
        fn = field_names{k};
        if isfield(rec, fn) && ~isempty(rec.(fn))
            v = rec.(fn);
            if isnumeric(v)
                out = double(v(1));
                return;
            elseif ischar(v) || isstring(v)
                out = str2double(v);
                return;
            end
        end
    end
end

function out = extract_string(rec, field_names, default_str)
    out = default_str;
    for k = 1:numel(field_names)
        fn = field_names{k};
        if isfield(rec, fn) && ~isempty(rec.(fn))
            raw_v = rec.(fn);
            if isdatetime(raw_v)
                out = char(datetime(raw_v, 'Format', 'yyyy-MM-dd'));
                return;
            elseif isduration(raw_v)
                out = char(duration(raw_v, 'Format', 'hh:mm'));
                return;
            elseif isnumeric(raw_v)
                if any(isnan(raw_v))
                    continue;
                end
                out = char(string(raw_v));
                return;
            end
            str_v = string(raw_v);
            if all(ismissing(str_v))
                continue;
            end
            out = char(str_v);
            return;
        end
    end
end
