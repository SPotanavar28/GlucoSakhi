function trend = linear_trend(values, timestamps, stable_threshold)
% LINEAR_TREND Ordinary Least Squares linear regression over elapsed days.
%
%   trend = linear_trend(values, timestamps)
%   trend = linear_trend(values, timestamps, stable_threshold)
%
%   Converts timestamps to elapsed days:
%       t = (timestamp - initial_timestamp) / 86400
%   Constructs design matrix:
%       X = [ones(n, 1), t]
%   Solves:
%       beta = X \ y
%
%   Inputs:
%       values           - Numeric vector of glucose readings (mg/dL).
%       timestamps       - Numeric vector of POSIX timestamps (seconds).
%       stable_threshold - (Optional) Slope magnitude threshold in mg/dL/day
%                          for 'Stable' classification (default: 0.5).
%
%   Output:
%       trend - Struct with fields: slope, intercept, predicted_values,
%               elapsed_days, sorted_timestamps, r_squared, classification,
%               stable_threshold, slope_unit, count, status, summary_message,
%               disclaimer.

    if nargin < 3 || isempty(stable_threshold) || ~isfinite(stable_threshold)
        stable_threshold = 0.5;
    else
        stable_threshold = abs(double(stable_threshold));
    end

    if nargin < 2 || isempty(values) || isempty(timestamps)
        trend = empty_trend(stable_threshold, 'insufficient_data', ...
            'At least 2 timestamped readings are needed to calculate a linear trend.');
        return;
    end

    values = double(values(:));
    timestamps = double(timestamps(:));

    if numel(values) ~= numel(timestamps)
        error('linear_trend:LengthMismatch', ...
            'values and timestamps must have the same length.');
    end

    valid_mask = ~isnan(values) & isfinite(values) & (values > 0) & ...
                 ~isnan(timestamps) & isfinite(timestamps);

    clean_vals = values(valid_mask);
    clean_ts = timestamps(valid_mask);

    if numel(clean_vals) < 2
        trend = empty_trend(stable_threshold, 'insufficient_data', ...
            'At least 2 valid readings are needed to calculate a linear trend.');
        trend.count = numel(clean_vals);
        return;
    end

    % Chronological sorting
    [sorted_ts, sort_idx] = sort(clean_ts, 'ascend');
    y = clean_vals(sort_idx);
    n = numel(y);

    initial_timestamp = sorted_ts(1);
    t = (sorted_ts - initial_timestamp) / 86400.0;

    % Guard against identical timestamps (zero elapsed time span)
    if max(t) - min(t) <= 1e-12
        trend = empty_trend(stable_threshold, 'insufficient_time_span', ...
            'All readings share the same timestamp; elapsed time span is zero.');
        trend.count = n;
        trend.sorted_timestamps = sorted_ts;
        trend.elapsed_days = t;
        return;
    end

    % Ordinary Least Squares: X * beta = y
    X = [ones(n, 1), t];
    beta = X \ y;

    intercept = beta(1);
    slope = beta(2);
    predicted = X * beta;

    % Coefficient of determination (R-squared)
    ss_res = sum((y - predicted).^2);
    ss_tot = sum((y - mean(y)).^2);
    if ss_tot <= 1e-12
        % Constant glucose values have zero residual and zero slope -> R^2 = 1.0
        r_squared = 1.0;
    else
        r_squared = max(0.0, 1.0 - (ss_res / ss_tot));
    end

    % Trend classification using configurable +/- stable_threshold
    if slope > stable_threshold
        classification = 'Increasing';
        summary_msg = 'Your readings have generally increased during this period.';
    elseif slope < -stable_threshold
        classification = 'Decreasing';
        summary_msg = 'Your readings have generally decreased during this period.';
    else
        classification = 'Stable';
        summary_msg = 'Your readings have remained fairly steady.';
    end

    trend = struct();
    trend.slope = slope;
    trend.intercept = intercept;
    trend.predicted_values = predicted;
    trend.elapsed_days = t;
    trend.sorted_timestamps = sorted_ts;
    trend.r_squared = r_squared;
    trend.classification = classification;
    trend.stable_threshold = stable_threshold;
    trend.slope_unit = 'mg/dL per day';
    trend.count = n;
    trend.status = 'ok';
    trend.summary_message = summary_msg;
    trend.disclaimer = 'Descriptive mathematical trend of recorded readings only; not a medical prediction.';
end

function s = empty_trend(stable_threshold, status_label, msg)
    s = struct();
    s.slope = NaN;
    s.intercept = NaN;
    s.predicted_values = [];
    s.elapsed_days = [];
    s.sorted_timestamps = [];
    s.r_squared = NaN;
    s.classification = 'Insufficient Data';
    s.stable_threshold = stable_threshold;
    s.slope_unit = 'mg/dL per day';
    s.count = 0;
    s.status = status_label;
    s.summary_message = msg;
    s.disclaimer = 'Descriptive mathematical trend of recorded readings only; not a medical prediction.';
end
