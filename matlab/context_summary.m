function summary = context_summary(values, contexts, min_observations)
% CONTEXT_SUMMARY Independent descriptive statistics grouped by meal context.
%
%   summary = context_summary(values, contexts)
%   summary = context_summary(values, contexts, min_observations)
%
%   Separates readings into:
%       - Fasting
%       - Before Meal
%       - After Meal (combines '1-Hour After Meal', '2-Hour After Meal', 'After Meal')
%       - Other
%
%   Calculates independent descriptive statistics for each category when at
%   least min_observations (default: 3) valid readings exist; otherwise returns
%   status = 'insufficient_data'.

    if nargin < 3 || isempty(min_observations)
        min_observations = 3;
    end
    min_observations = max(1, round(double(min_observations)));

    categories = {'Fasting', 'Before Meal', 'After Meal', 'Other'};
    field_keys = {'fasting', 'before_meal', 'after_meal', 'other'};

    summary = struct();
    summary.min_observations = min_observations;

    if nargin < 2 || isempty(values) || isempty(contexts)
        for k = 1:numel(categories)
            summary.(field_keys{k}) = insufficient_context_struct(categories{k}, 0, min_observations);
        end
        return;
    end

    values = double(values(:));
    if ischar(contexts)
        contexts = cellstr(contexts);
    elseif isstring(contexts)
        contexts = cellstr(contexts(:));
    elseif ~iscell(contexts)
        error('context_summary:InvalidContextType', ...
            'contexts must be a cell array of character vectors or string array.');
    else
        contexts = contexts(:);
    end

    if numel(values) ~= numel(contexts)
        error('context_summary:LengthMismatch', ...
            'values and contexts must have the same length.');
    end

    % Normalize each context string into one of the 4 canonical groups
    normalized = cell(numel(contexts), 1);
    for i = 1:numel(contexts)
        raw_c = lower(strtrim(char(contexts{i})));
        if strcmp(raw_c, 'fasting')
            normalized{i} = 'Fasting';
        elseif strcmp(raw_c, 'before meal') || strcmp(raw_c, 'before_meal') || strcmp(raw_c, 'pre-meal')
            normalized{i} = 'Before Meal';
        elseif contains(raw_c, 'after meal') || contains(raw_c, 'after_meal') || contains(raw_c, 'post-meal')
            normalized{i} = 'After Meal';
        else
            normalized{i} = 'Other';
        end
    end

    valid_mask = ~isnan(values) & isfinite(values) & (values > 0);

    for k = 1:numel(categories)
        cat_name = categories{k};
        fkey = field_keys{k};
        cat_mask = valid_mask & strcmp(normalized, cat_name);
        cat_vals = values(cat_mask);
        n_cat = numel(cat_vals);

        if n_cat < min_observations
            summary.(fkey) = insufficient_context_struct(cat_name, n_cat, min_observations);
        else
            st = descriptive_stats(cat_vals);
            st.category = cat_name;
            st.min_observations = min_observations;
            st.status = 'ok';
            summary.(fkey) = st;
        end
    end
end

function s = insufficient_context_struct(cat_name, count_val, min_obs)
    s = struct();
    s.category = cat_name;
    s.count = count_val;
    s.min_observations = min_obs;
    s.mean = NaN;
    s.median = NaN;
    s.variance = NaN;
    s.std_dev = NaN;
    s.min = NaN;
    s.max = NaN;
    s.status = 'insufficient_data';
    s.notes = sprintf('Insufficient data: %d reading(s) recorded; at least %d required.', ...
        count_val, min_obs);
end
