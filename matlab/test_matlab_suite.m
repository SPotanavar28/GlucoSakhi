function test_matlab_suite()
% TEST_MATLAB_SUITE Unit tests for GlucoSakhi MATLAB computational modules.
%
%   Run in MATLAB:
%       cd('matlab')
%       test_matlab_suite

    tol = 1e-6;
    fprintf('=== Running GlucoSakhi MATLAB Test Suite ===\n');

    %% 1. Mean, Median, Sample Variance (N-1), Std Dev, Min, Max
    vals = [100, 120, 140, 160, 180];
    st = descriptive_stats(vals);
    assert(st.count == 5, 'Expected 5 observations');
    assert(abs(st.mean - 140.0) < tol, 'Mean mismatch');
    assert(abs(st.median - 140.0) < tol, 'Median mismatch');
    assert(abs(st.variance - 1000.0) < tol, 'Sample variance (N-1) mismatch');
    assert(abs(st.std_dev - sqrt(1000.0)) < tol, 'Sample std dev mismatch');
    assert(abs(st.min - 100.0) < tol, 'Min mismatch');
    assert(abs(st.max - 180.0) < tol, 'Max mismatch');
    fprintf('[PASS] 1. Descriptive statistics (mean, median, variance N-1, std, min, max)\n');

    %% 2. Empty dataset
    st_empty = descriptive_stats([]);
    assert(st_empty.count == 0, 'Empty count should be 0');
    assert(isnan(st_empty.mean), 'Empty mean should be NaN');
    assert(strcmp(st_empty.status, 'empty'), 'Empty status mismatch');
    fprintf('[PASS] 2. Empty dataset handling\n');

    %% 3. Single reading
    st_single = descriptive_stats(115);
    assert(st_single.count == 1, 'Single count should be 1');
    assert(abs(st_single.mean - 115.0) < tol, 'Single mean mismatch');
    assert(isnan(st_single.variance), 'Single variance should be NaN');
    assert(strcmp(st_single.status, 'single_observation'), 'Single status mismatch');
    fprintf('[PASS] 3. Single reading handling\n');

    %% 4. Missing and invalid values (NaN, Inf, <= 0)
    st_dirty = descriptive_stats([110, NaN, 130, Inf, -20, 0, 150]);
    assert(st_dirty.count == 3, 'Should keep only 3 valid readings');
    assert(abs(st_dirty.mean - 130.0) < tol, 'Dirty mean mismatch');
    fprintf('[PASS] 4. Missing/invalid value filtering\n');

    %% 5. Windowed descriptive stats (7, 14, 30, 90 days)
    day_sec = 86400;
    base_ts = 1700000000;
    ts_win = base_ts + [0, 20, 60, 88, 92] * day_sec;
    vals_win = [200, 160, 140, 110, 120];
    st_7 = descriptive_stats(vals_win, ts_win, 7, base_ts + 92 * day_sec);
    assert(st_7.count == 2, '7-day window should include days 88 and 92');
    assert(abs(st_7.mean - 115.0) < tol, '7-day window mean mismatch');
    st_30 = descriptive_stats(vals_win, ts_win, 30, base_ts + 92 * day_sec);
    assert(st_30.count == 2, '30-day window count mismatch');
    st_90 = descriptive_stats(vals_win, ts_win, 90, base_ts + 92 * day_sec);
    assert(st_90.count == 4, '90-day window should include 4 readings');
    fprintf('[PASS] 5. Time-window filtering (7/14/30/90 days)\n');

    %% 6. Moving average boundaries and irregular unsorted timestamps (no zero padding)
    ma_res = moving_average([150, 90, 120, 180], [300, 100, 200, 400], 3);
    % Sorted order: ts=[100, 200, 300, 400], vals=[90, 120, 150, 180]
    % Centered w=3 without zero padding:
    % idx 1: mean([90, 120]) = 105
    % idx 2: mean([90, 120, 150]) = 120
    % idx 3: mean([120, 150, 180]) = 150
    % idx 4: mean([150, 180]) = 165
    expected_ma = [105; 120; 150; 165];
    assert(all(abs(ma_res.smoothed_values - expected_ma) < tol), 'Moving average boundary/sorting mismatch');
    fprintf('[PASS] 6. Centered moving average boundaries and chronological sorting\n');

    %% 7. Linear trend: Increasing, Decreasing, Stable
    ts_trend = base_ts + (0:4) * day_sec;
    % Exact slope = +5 mg/dL/day
    tr_inc = linear_trend([100, 105, 110, 115, 120], ts_trend, 0.5);
    assert(abs(tr_inc.slope - 5.0) < tol, 'Increasing slope mismatch');
    assert(abs(tr_inc.r_squared - 1.0) < tol, 'Exact line R^2 should be 1');
    assert(strcmp(tr_inc.classification, 'Increasing'), 'Should classify as Increasing');

    % Exact slope = -4 mg/dL/day
    tr_dec = linear_trend([140, 136, 132, 128, 124], ts_trend, 0.5);
    assert(abs(tr_dec.slope + 4.0) < tol, 'Decreasing slope mismatch');
    assert(strcmp(tr_dec.classification, 'Decreasing'), 'Should classify as Decreasing');

    % Slope = +0.25 mg/dL/day (within +/- 0.5 threshold -> Stable)
    tr_stb = linear_trend([120, 120.25, 120.5, 120.75, 121.0], ts_trend, 0.5);
    assert(abs(tr_stb.slope - 0.25) < tol, 'Stable slope mismatch');
    assert(strcmp(tr_stb.classification, 'Stable'), 'Should classify as Stable');
    fprintf('[PASS] 7. Linear trend OLS (Increasing, Decreasing, Stable)\n');

    %% 8. Context summary separation and insufficient data (< 3)
    ctx_vals = [95, 100, 105, 118, 122, 145, 155, 165, 130];
    ctx_labels = {'Fasting', 'Fasting', 'Fasting', ...
                  'Before Meal', 'Before Meal', ...
                  '1-Hour After Meal', '2-Hour After Meal', 'After Meal', ...
                  'Other'};
    cs = context_summary(ctx_vals, ctx_labels, 3);
    assert(strcmp(cs.fasting.status, 'ok') && cs.fasting.count == 3, 'Fasting should have 3 readings');
    assert(abs(cs.fasting.mean - 100.0) < tol, 'Fasting mean mismatch');
    assert(strcmp(cs.before_meal.status, 'insufficient_data') && cs.before_meal.count == 2, ...
        'Before Meal (<3) should return insufficient_data');
    assert(strcmp(cs.after_meal.status, 'ok') && cs.after_meal.count == 3, ...
        'After Meal should combine 1h and 2h post-meal readings');
    assert(abs(cs.after_meal.mean - 155.0) < tol, 'After Meal mean mismatch');
    assert(strcmp(cs.other.status, 'insufficient_data') && cs.other.count == 1, ...
        'Other (<3) should return insufficient_data');
    fprintf('[PASS] 8. Context separation and insufficient data (<3) handling\n');

    %% 9. Time in Range percentages
    tir = time_in_range([65, 80, 120, 175, 210], 70, 180);
    assert(tir.total_observations == 5, 'Total TIR observations mismatch');
    assert(tir.below_count == 1 && abs(tir.below_pct - 20.0) < tol, 'Below target mismatch');
    assert(tir.within_count == 3 && abs(tir.within_pct - 60.0) < tol, 'Within target mismatch');
    assert(tir.above_count == 1 && abs(tir.above_pct - 20.0) < tol, 'Above target mismatch');
    fprintf('[PASS] 9. Time-in-range counts and percentages\n');

    %% 10. Small dataset (2 readings) & zero-valued vs missing distinction
    st_two = descriptive_stats([110, 130]);
    assert(st_two.count == 2 && abs(st_two.mean - 120.0) < tol && strcmp(st_two.status, 'ok'), ...
        'Two-reading descriptive stats mismatch');
    ma_two = moving_average([110, 130], [base_ts, base_ts + day_sec], 3);
    assert(strcmp(ma_two.status, 'small_sample') && numel(ma_two.smoothed_values) == 2, ...
        'Two-reading moving average mismatch');
    assert(all(abs(ma_two.smoothed_values - [120; 120]) < tol), 'Two-reading MA values mismatch');
    tr_same_ts = linear_trend([110, 130], [base_ts, base_ts], 0.5);
    assert(strcmp(tr_same_ts.status, 'insufficient_time_span') && isnan(tr_same_ts.slope), ...
        'Identical timestamp trend should return insufficient_time_span');
    cs_two = context_summary([110, 130], {'Fasting', 'Fasting'}, 3);
    assert(strcmp(cs_two.fasting.status, 'insufficient_data') && cs_two.fasting.count == 2, ...
        'Two-reading context should return insufficient_data');
    fprintf('[PASS] 10. Small dataset (2 readings) and identical timestamp handling\n');

    fprintf('=== All 10 GlucoSakhi MATLAB test groups passed! ===\n');
end
