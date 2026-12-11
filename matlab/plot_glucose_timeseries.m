function plot_info = plot_glucose_timeseries(timestamps, values, smoothed_values, low_target, high_target, output_path, unit_label)
% PLOT_GLUCOSE_TIMESERIES Render a clean, accessible MATLAB time-series figure.
%
%   plot_info = plot_glucose_timeseries(timestamps, values, smoothed_values, ...
%                                       low_target, high_target, output_path, unit_label)
%
%   Plots:
%       - Shaded configured target range band
%       - Individual blood glucose readings
%       - Reading-based centered moving-average line
%   Saves the figure using exportgraphics() (with saveas() fallback).

    if nargin < 7 || isempty(unit_label)
        unit_label = 'mg/dL';
    end

    plot_info = struct('created', false, 'output_path', '', 'message', '');

    if isempty(timestamps) || isempty(values) || isempty(output_path)
        plot_info.message = 'Missing timestamps, values, or output_path.';
        return;
    end

    timestamps = double(timestamps(:));
    values = double(values(:));
    if isempty(smoothed_values)
        smoothed_values = NaN(size(values));
    else
        smoothed_values = double(smoothed_values(:));
    end

    dt = datetime(timestamps, 'ConvertFrom', 'posixtime', 'TimeZone', 'UTC');

    fig = figure('Visible', 'off', 'Color', [1, 0.988, 0.973], 'Position', [100, 100, 900, 420]);
    cleanupObj = onCleanup(@() close(fig));

    ax = axes(fig);
    hold(ax, 'on');
    set(ax, 'Color', [1, 1, 1], ...
        'XColor', [0.506, 0.486, 0.537], ...
        'YColor', [0.506, 0.486, 0.537], ...
        'GridColor', [0.863, 0.816, 0.918], ...
        'GridAlpha', 0.45, ...
        'FontSize', 11);
    grid(ax, 'on');

    % Shaded target range band if configured
    if ~isempty(low_target) && ~isempty(high_target) && ...
            isfinite(low_target) && isfinite(high_target) && (low_target < high_target)
        x_min = min(dt);
        x_max = max(dt);
        if x_min == x_max
            x_min = x_min - hours(6);
            x_max = x_max + hours(6);
        end
        patch(ax, [x_min, x_max, x_max, x_min], ...
            [low_target, low_target, high_target, high_target], ...
            [0.957, 0.941, 0.980], 'EdgeColor', 'none', 'FaceAlpha', 0.85, ...
            'DisplayName', 'Configured target range');
    end

    % Individual readings
    scatter(ax, dt, values, 46, [0.318, 0.271, 0.408], 'filled', ...
        'MarkerFaceAlpha', 0.85, 'DisplayName', 'Recorded readings');

    % Centered moving-average trend line
    valid_smooth = ~isnan(smoothed_values) & isfinite(smoothed_values);
    if any(valid_smooth)
        plot(ax, dt(valid_smooth), smoothed_values(valid_smooth), '-', ...
            'Color', [0.180, 0.490, 0.549], 'LineWidth', 2.4, ...
            'DisplayName', 'Reading-based moving average');
    end

    title(ax, 'Blood Sugar Trend (MATLAB Analysis)', ...
        'Color', [0.161, 0.145, 0.212], 'FontSize', 14, 'FontWeight', 'bold');
    xlabel(ax, 'Date', 'Color', [0.161, 0.145, 0.212]);
    ylabel(ax, sprintf('Glucose (%s)', unit_label), 'Color', [0.161, 0.145, 0.212]);
    legend(ax, 'Location', 'northoutside', 'Orientation', 'horizontal', 'Box', 'off');

    % Ensure parent directory exists
    [out_dir, ~, ~] = fileparts(char(output_path));
    if ~isempty(out_dir) && ~exist(out_dir, 'dir')
        mkdir(out_dir);
    end

    try
        exportgraphics(fig, char(output_path), 'Resolution', 150);
    catch
        saveas(fig, char(output_path));
    end

    plot_info.created = true;
    plot_info.output_path = char(output_path);
    plot_info.message = 'Plot generated successfully by MATLAB.';
end
