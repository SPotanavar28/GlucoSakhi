function stats = descriptive_stats(values, timestamps, window_days, reference_time)
% DESCRIPTIVE_STATS Compute descriptive statistics for blood glucose readings.
%
%   stats = descriptive_stats(values)
%   stats = descriptive_stats(values, timestamps, window_days, reference_time)
%
%   Calculates mean, median, sample variance (N-1 degrees of freedom),
%   sample standard deviation, minimum, maximum, and valid observation count.
%   Handles NaN/Inf/non-positive invalid records, empty datasets, and
%   optional time-window filtering (7, 14, 30, 90 days, or Inf for all).
%
%   Inputs:
%       values         - Numeric vector of glucose readings (mg/dL).
%       timestamps     - (Optional) Numeric vector of POSIX timestamps (seconds).
%       window_days    - (Optional) Positive scalar window in days (7, 14, 30, 90) or Inf.
%       reference_time - (Optional) POSIX timestamp anchor; defaults to max valid timestamp.
%
%   Output:
%       stats - Struct with fields: count, mean, median, variance, std_dev,
%               min, max, window_days, status, notes.

    if nargin < 1 || isempty(values)
        stats = empty_stats(Inf, 'empty', 'No glucose readings provided.');
        return;
    end

    if nargin < 2
        timestamps = [];
    end
    if nargin < 3 || isempty(window_days)
        window_days = Inf;
    end
    if nargin < 4
        reference_time = [];
    end

    values = double(values(:));

    % Filter invalid records: must be finite, non-NaN, and strictly positive
    valid_mask = ~isnan(values) & isfinite(values) & (values > 0);

    if ~isempty(timestamps)
        timestamps = double(timestamps(:));
        if numel(timestamps) ~= numel(values)
            error('descriptive_stats:LengthMismatch', ...
                'values and timestamps must have the same length.');
        end
        valid_mask = valid_mask & ~isnan(timestamps) & isfinite(timestamps);
    end

    clean_values = values(valid_mask);

    if isempty(clean_values)
        stats = empty_stats(window_days, 'empty', 'No valid positive finite glucose readings found.');
        return;
    end

    % Optional time-window filtering (7, 14, 30, 90 days)
    if ~isempty(timestamps) && isfinite(window_days) && window_days > 0
        clean_ts = timestamps(valid_mask);
        if isempty(reference_time) || ~isfinite(reference_time)
            ref_ts = max(clean_ts);
        else
            ref_ts = double(reference_time);
        end
        cutoff_ts = ref_ts - (double(window_days) * 86400.0);
        in_window = (clean_ts >= cutoff_ts) & (clean_ts <= ref_ts);
        clean_values = clean_values(in_window);
    end

    n = numel(clean_values);
    if n == 0
        stats = empty_stats(window_days, 'empty', 'No readings within the selected time window.');
        return;
    end

    stats = struct();
    stats.count = n;
    stats.mean = mean(clean_values);
    stats.median = median(clean_values);

    % Sample variance and standard deviation with N-1 degrees of freedom
    if n >= 2
        stats.variance = var(clean_values, 0);
        stats.std_dev = std(clean_values, 0);
        stats.status = 'ok';
        stats.notes = 'Computed using MATLAB sample statistics (N-1 degrees of freedom).';
    else
        stats.variance = NaN;
        stats.std_dev = NaN;
        stats.status = 'single_observation';
        stats.notes = 'Only 1 observation available; sample variance requires at least 2 observations.';
    end

    stats.min = min(clean_values);
    stats.max = max(clean_values);
    if isfinite(window_days)
        stats.window_days = double(window_days);
    else
        stats.window_days = 'all';
    end
end

function s = empty_stats(window_days, status_label, note_msg)
    s = struct();
    s.count = 0;
    s.mean = NaN;
    s.median = NaN;
    s.variance = NaN;
    s.std_dev = NaN;
    s.min = NaN;
    s.max = NaN;
    if isfinite(window_days)
        s.window_days = double(window_days);
    else
        s.window_days = 'all';
    end
    s.status = status_label;
    s.notes = note_msg;
end
