function result = moving_average(values, timestamps, window_size)
% MOVING_AVERAGE Centered reading-based moving-average filter for SMBG data.
%
%   result = moving_average(values)
%   result = moving_average(values, timestamps, window_size)
%
%   Applies a centered moving average over chronologically sorted readings.
%   Because self-monitoring of blood glucose (SMBG) readings are irregularly
%   sampled in time, this filter is reading-based rather than uniform-time.
%   Boundary points use available valid neighbors with no artificial zero padding.
%
%   Inputs:
%       values      - Numeric vector of glucose readings.
%       timestamps  - (Optional) POSIX timestamps (seconds) for chronological sorting.
%       window_size - (Optional) Positive integer window size (default: 3).
%
%   Output:
%       result - Struct with fields: sorted_values, sorted_timestamps,
%                smoothed_values, window_size, count, status, method_description.

    if nargin < 3 || isempty(window_size)
        window_size = 3;
    end
    window_size = max(1, round(double(window_size)));

    if nargin < 1 || isempty(values)
        result = struct( ...
            'sorted_values', [], ...
            'sorted_timestamps', [], ...
            'smoothed_values', [], ...
            'window_size', window_size, ...
            'count', 0, ...
            'status', 'empty', ...
            'method_description', 'Reading-based centered moving average (SMBG readings are irregularly sampled; no zero padding).' ...
        );
        return;
    end

    values = double(values(:));
    n_raw = numel(values);

    if nargin < 2 || isempty(timestamps)
        timestamps = (1:n_raw)';
    else
        timestamps = double(timestamps(:));
        if numel(timestamps) ~= n_raw
            error('moving_average:LengthMismatch', ...
                'values and timestamps must have the same length.');
        end
    end

    % Keep finite positive readings with finite timestamps
    valid_mask = ~isnan(values) & isfinite(values) & (values > 0) & ...
                 ~isnan(timestamps) & isfinite(timestamps);

    clean_values = values(valid_mask);
    clean_ts = timestamps(valid_mask);

    if isempty(clean_values)
        result = struct( ...
            'sorted_values', [], ...
            'sorted_timestamps', [], ...
            'smoothed_values', [], ...
            'window_size', window_size, ...
            'count', 0, ...
            'status', 'empty', ...
            'method_description', 'Reading-based centered moving average (SMBG readings are irregularly sampled; no zero padding).' ...
        );
        return;
    end

    % Chronological sorting (stable sort preserves original order on ties)
    [sorted_ts, sort_idx] = sort(clean_ts, 'ascend');
    sorted_vals = clean_values(sort_idx);
    n = numel(sorted_vals);

    % Centered window offsets without artificial zero padding at boundaries
    half_left = floor((window_size - 1) / 2);
    half_right = ceil((window_size - 1) / 2);

    smoothed = NaN(n, 1);
    for i = 1:n
        left_idx = max(1, i - half_left);
        right_idx = min(n, i + half_right);
        window_slice = sorted_vals(left_idx:right_idx);
        valid_slice = window_slice(~isnan(window_slice) & isfinite(window_slice));
        if ~isempty(valid_slice)
            smoothed(i) = mean(valid_slice);
        end
    end

    if n < window_size
        status_label = 'small_sample';
    else
        status_label = 'ok';
    end

    result = struct();
    result.sorted_values = sorted_vals;
    result.sorted_timestamps = sorted_ts;
    result.smoothed_values = smoothed;
    result.window_size = window_size;
    result.count = n;
    result.status = status_label;
    result.method_description = sprintf( ...
        'Reading-based centered moving average (window = %d readings; SMBG readings are irregularly sampled; boundary points averaged without zero padding).', ...
        window_size);
end
