import { Language, ReadingContext } from '../types/glucosakhi';

export interface Translations {
  brand: string;
  brandDevanagari: string;
  tagline: string;
  intro: string;
  startBtn: string;
  simpleMode: string;
  simpleModeDesc: string;
  detailedMode: string;
  detailedModeDesc: string;
  languageLabel: string;
  nav: {
    welcome: string;
    dashboard: string;
    add: string;
    readings: string;
    analysis: string;
    reports: string;
    settings: string;
  };
  dashboard: {
    title: string;
    latestReading: string;
    addReading: string;
    averageGlucose: string;
    highestReading: string;
    lowestReading: string;
    totalReadings: string;
    inTargetPct: string;
    weeklyTrend: string;
    patternSummary: string;
    listenBtn: string;
    stopListenBtn: string;
    noReadingsYet: string;
    loadSampleDemo: string;
    matlabRequiredTitle: string;
    matlabRequiredDesc: string;
    importBatchBtn: string;
    exportBatchCsvBtn: string;
  };
  status: {
    within: string;
    above: string;
    below: string;
    unconfigured: string;
    empty: string;
  };
  trends: {
    Increasing: string;
    Decreasing: string;
    Stable: string;
    'Insufficient Data': string;
  };
  contexts: Record<ReadingContext, string>;
  addForm: {
    titleAdd: string;
    titleEdit: string;
    glucoseLabel: string;
    dateLabel: string;
    timeLabel: string;
    contextLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    saveBtn: string;
    updateBtn: string;
    cancelBtn: string;
    savedSuccess: string;
  };
  readingsPage: {
    title: string;
    searchPlaceholder: string;
    allContexts: string;
    exportCsv: string;
    importCsv: string;
    noMatches: string;
    edit: string;
    delete: string;
    confirmDeleteTitle: string;
    confirmDeleteBody: string;
    confirmDeleteBtn: string;
  };
  analysisPage: {
    title: string;
    subtitle: string;
    periodLabel: string;
    daysLabel: string;
    reRunMatlab: string;
  };
  reportsPage: {
    title: string;
    subtitle: string;
    downloadPdf: string;
    downloadCsv: string;
    disclaimer: string;
    selectedPeriod: string;
    selectedUnit: string;
  };
  settingsPage: {
    title: string;
    profileSection: string;
    displayName: string;
    age: string;
    unit: string;
    targetSection: string;
    targetNote: string;
    targetLow: string;
    targetHigh: string;
    applyDemoTarget: string;
    clearTarget: string;
    accessibilitySection: string;
    textSize: string;
    normal: string;
    large: string;
    voiceEnabled: string;
    dataSection: string;
    backupJson: string;
    restoreJson: string;
    deleteAll: string;
    deleteAllConfirm: string;
    savedNotice: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brand: 'GlucoSakhi',
    brandDevanagari: 'ग्लाइको सखी',
    tagline: 'A Little Care, A Better Understanding.',
    intro:
      'A calm, friendly companion to record your blood glucose readings, follow simple patterns, and view clear analytical trends.',
    startBtn: 'Continue to Dashboard',
    simpleMode: 'Simple Mode',
    simpleModeDesc: 'Large text, clear icons, voice readout, and gentle summaries.',
    detailedMode: 'Detailed Mode',
    detailedModeDesc: 'Full numerical statistics, regression slope, context tables, and reports.',
    languageLabel: 'Language',
    nav: {
      welcome: 'Welcome',
      dashboard: 'Dashboard',
      add: 'Add Reading',
      readings: 'My Readings',
      analysis: 'My Analysis',
      reports: 'Reports',
      settings: 'Settings',
    },
    dashboard: {
      title: 'Your Glucose Overview',
      latestReading: 'Your Latest Reading',
      addReading: 'Add Reading',
      averageGlucose: 'Average Glucose',
      highestReading: 'Highest Reading',
      lowestReading: 'Lowest Reading',
      totalReadings: 'Total Readings',
      inTargetPct: 'Readings Within Target',
      weeklyTrend: 'Recent Blood Sugar Trend',
      patternSummary: 'Recent Pattern',
      listenBtn: 'Listen Aloud',
      stopListenBtn: 'Stop Voice',
      noReadingsYet: 'No blood glucose readings recorded yet. Add your first reading to begin.',
      loadSampleDemo: 'Load Synthetic Sample Records (Demo)',
      matlabRequiredTitle: 'MATLAB Analysis Engine Status',
      matlabRequiredDesc:
        'Statistical metrics and trend lines are calculated exclusively by MATLAB—never estimated in JavaScript or Python.',
      importBatchBtn: 'Import MATLAB Batch JSON',
      exportBatchCsvBtn: 'Export CSV for MATLAB',
    },
    status: {
      within: 'Within your configured target range.',
      above: 'Above your configured target range.',
      below: 'Below your configured target range.',
      unconfigured: 'Target range is not configured yet. You can enter your clinician-provided range in Settings.',
      empty: 'No reading recorded yet.',
    },
    trends: {
      Increasing: 'Your readings have generally increased during this period.',
      Decreasing: 'Your readings have generally decreased during this period.',
      Stable: 'Your readings have remained fairly steady.',
      'Insufficient Data': 'Record at least 2 readings on different times to see a trend.',
    },
    contexts: {
      Fasting: 'Fasting',
      'Before Meal': 'Before Meal',
      '1-Hour After Meal': '1-Hour After Meal',
      '2-Hour After Meal': '2-Hour After Meal',
      Other: 'Other',
    },
    addForm: {
      titleAdd: 'Add Blood Glucose Reading',
      titleEdit: 'Edit Blood Glucose Reading',
      glucoseLabel: 'Blood Glucose',
      dateLabel: 'Date',
      timeLabel: 'Time',
      contextLabel: 'When was this taken?',
      notesLabel: 'Notes (Optional)',
      notesPlaceholder: 'e.g., After morning walk or light breakfast',
      saveBtn: 'Save Reading',
      updateBtn: 'Update Reading',
      cancelBtn: 'Cancel',
      savedSuccess: 'Reading saved locally.',
    },
    readingsPage: {
      title: 'My Readings',
      searchPlaceholder: 'Search notes, date, or glucose value...',
      allContexts: 'All Contexts',
      exportCsv: 'Export CSV',
      importCsv: 'Import CSV',
      noMatches: 'No readings match your current filters.',
      edit: 'Edit',
      delete: 'Delete',
      confirmDeleteTitle: 'Delete Reading?',
      confirmDeleteBody: 'This reading will be permanently removed from your local records.',
      confirmDeleteBtn: 'Yes, Delete',
    },
    analysisPage: {
      title: 'My Glucose Analysis',
      subtitle: 'Automatic mathematical analysis of your recorded readings using MATLAB-equivalent algorithms.',
      periodLabel: 'Analysis Period',
      daysLabel: 'days',
      reRunMatlab: 'Run Analysis',
    },
    reportsPage: {
      title: 'Analytical Reports',
      subtitle: 'Run analysis and download clean personal tracking summaries in PDF or CSV format.',
      downloadPdf: 'Download PDF Report',
      downloadCsv: 'Download CSV Report',
      disclaimer:
        'Informational Tracking Notice: This report summarizes personal readings for informational tracking only and does not replace professional medical advice, diagnosis, or treatment.',
      selectedPeriod: 'Selected Period',
      selectedUnit: 'Measurement Unit',
    },
    settingsPage: {
      title: 'Settings & Privacy',
      profileSection: 'Personal Profile (Optional)',
      displayName: 'Display Name',
      age: 'Age',
      unit: 'Glucose Measurement Unit',
      targetSection: 'Clinician-Provided Target Range',
      targetNote:
        'GlucoSakhi does not prescribe medical targets. Please enter the range recommended by your doctor.',
      targetLow: 'Lower Target',
      targetHigh: 'Upper Target',
      applyDemoTarget: 'Apply Demo Target (70–180 mg/dL)',
      clearTarget: 'Clear Target',
      accessibilitySection: 'Accessibility & Voice',
      textSize: 'Text Size',
      normal: 'Standard',
      large: 'Large',
      voiceEnabled: 'Enable spoken explanations (Simple Mode)',
      dataSection: 'Local Privacy, Backup & Reset',
      backupJson: 'Download JSON Backup',
      restoreJson: 'Restore JSON Backup',
      deleteAll: 'Delete All Local Data',
      deleteAllConfirm: 'Are you sure you want to permanently delete all local readings and settings?',
      savedNotice: 'Settings updated.',
    },
  },
  kn: {
    brand: 'ಗ್ಲುಕೋಸಖಿ',
    brandDevanagari: 'GlucoSakhi · ಗ್ಲೈಕೋ ಸಖಿ',
    tagline: 'ಒಂದು ಚಿಕ್ಕ ಕಾಳಜಿ, ಉತ್ತಮ ತಿಳುವಳಿಕೆ.',
    intro:
      'ನಿಮ್ಮ ರಕ್ತದ ಸಕ್ಕರೆ ಅಳತೆಗಳನ್ನು ದಾಖಲಿಸಲು, ಸರಳ ಮಾದರಿಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಮತ್ತು MATLAB ವಿಶ್ಲೇಷಣೆಯನ್ನು ನೋಡಲು ಸ್ನೇಹಪರ ಸಂಗಾತಿ.',
    startBtn: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ',
    simpleMode: 'ಸರಳ ಮೋಡ್ (Simple)',
    simpleModeDesc: 'ದೊಡ್ಡ ಅಕ್ಷರಗಳು, ಸ್ಪಷ್ಟ ಚಿಹ್ನೆಗಳು, ಧ್ವನಿ ವಿವರಣೆ ಮತ್ತು ಸುಲಭ ನೋಟ.',
    detailedMode: 'ವಿವರವಾದ ಮೋಡ್ (Detailed)',
    detailedModeDesc: 'ಸಂಪೂರ್ಣ MATLAB ಅಂಕಿಅಂಶಗಳು, ಗ್ರಾಫ್‌ಗಳು ಮತ್ತು ವರದಿಗಳು.',
    languageLabel: 'ಭಾಷೆ / Language',
    nav: {
      welcome: 'ಸ್ವಾಗತ',
      dashboard: 'ಮುಖಪುಟ',
      add: 'ಅಳತೆ ಸೇರಿಸಿ',
      readings: 'ನನ್ನ ಅಳತೆಗಳು',
      analysis: 'ನನ್ನ ವಿಶ್ಲೇಷಣೆ',
      reports: 'ವರದಿಗಳು',
      settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    },
    dashboard: {
      title: 'ನಿಮ್ಮ ಸಕ್ಕರೆ ಮಟ್ಟದ ಸಾರಾಂಶ',
      latestReading: 'ನಿಮ್ಮ ಇತ್ತೀಚಿನ ಅಳತೆ',
      addReading: 'ಹೊಸ ಅಳತೆ ಸೇರಿಸಿ',
      averageGlucose: 'ಸರಾಸರಿ ಮಟ್ಟ',
      highestReading: 'ಗರಿಷ್ಠ ಅಳತೆ',
      lowestReading: 'ಕನಿಷ್ಠ ಅಳತೆ',
      totalReadings: 'ಒಟ್ಟು ಅಳತೆಗಳು',
      inTargetPct: 'ಗುರಿ ವ್ಯಾಪ್ತಿಯಲ್ಲಿರುವ ಅಳತೆಗಳು',
      weeklyTrend: 'ಇತ್ತೀಚಿನ ಸಕ್ಕರೆ ಮಟ್ಟದ ಪ್ರವೃತ್ತಿ',
      patternSummary: 'ಇತ್ತೀಚಿನ ಮಾದರಿ',
      listenBtn: 'ಕೇಳಿ (ಧ್ವನಿ)',
      stopListenBtn: 'ಧ್ವನಿ ನಿಲ್ಲಿಸಿ',
      noReadingsYet: 'ಇನ್ನೂ ಯಾವುದೇ ಅಳತೆ ದಾಖಲಾಗಿಲ್ಲ. ಪ್ರಾರಂಭಿಸಲು ನಿಮ್ಮ ಮೊದಲ ಅಳತೆಯನ್ನು ಸೇರಿಸಿ.',
      loadSampleDemo: 'ಮಾದರಿ (ಡೆಮೊ) ಅಳತೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಿ',
      matlabRequiredTitle: 'MATLAB ವಿಶ್ಲೇಷಣೆ ಸ್ಥಿತಿ',
      matlabRequiredDesc:
        'ಎಲ್ಲಾ ಅಂಕಿಅಂಶಗಳು ಮತ್ತು ಪ್ರವೃತ್ತಿಗಳನ್ನು MATLAB ಮಾತ್ರ ಲೆಕ್ಕಾಚಾರ ಮಾಡುತ್ತದೆ.',
      importBatchBtn: 'MATLAB JSON ಆಮದು ಮಾಡಿ',
      exportBatchCsvBtn: 'MATLAB ಗಾಗಿ CSV ರಫ್ತು ಮಾಡಿ',
    },
    status: {
      within: 'ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿಯ ಒಳಗಿದೆ.',
      above: 'ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿಗಿಂತ ಹೆಚ್ಚಾಗಿದೆ.',
      below: 'ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.',
      unconfigured: 'ಗುರಿ ವ್ಯಾಪ್ತಿಯನ್ನು ಇನ್ನೂ ನಮೂದಿಸಿಲ್ಲ. ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ವೈದ್ಯರು ನೀಡಿದ ವ್ಯಾಪ್ತಿಯನ್ನು ಸೇರಿಸಿ.',
      empty: 'ಇನ್ನೂ ಅಳತೆ ದಾಖಲಾಗಿಲ್ಲ.',
    },
    trends: {
      Increasing: 'ಈ ಅವಧಿಯಲ್ಲಿ ನಿಮ್ಮ ಅಳತೆಗಳು ಸಾಮಾನ್ಯವಾಗಿ ಹೆಚ್ಚಾಗಿವೆ.',
      Decreasing: 'ಈ ಅವಧಿಯಲ್ಲಿ ನಿಮ್ಮ ಅಳತೆಗಳು ಸಾಮಾನ್ಯವಾಗಿ ಕಡಿಮೆಯಾಗಿವೆ.',
      Stable: 'ನಿಮ್ಮ ಅಳತೆಗಳು ಸ್ಥಿರವಾಗಿವೆ.',
      'Insufficient Data': 'ಪ್ರವೃತ್ತಿ ನೋಡಲು ಕನಿಷ್ಠ 2 ಅಳತೆಗಳನ್ನು ದಾಖಲಿಸಿ.',
    },
    contexts: {
      Fasting: 'ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ (Fasting)',
      'Before Meal': 'ಊಟಕ್ಕೆ ಮೊದಲು',
      '1-Hour After Meal': 'ಊಟದ 1 ಗಂಟೆ ನಂತರ',
      '2-Hour After Meal': 'ಊಟದ 2 ಗಂಟೆ ನಂತರ',
      Other: 'ಇತರೆ',
    },
    addForm: {
      titleAdd: 'ಹೊಸ ರಕ್ತದ ಸಕ್ಕರೆ ಅಳತೆ ಸೇರಿಸಿ',
      titleEdit: 'ಅಳತೆಯನ್ನು ತಿದ್ದುಪಡಿ ಮಾಡಿ',
      glucoseLabel: 'ರಕ್ತದ ಸಕ್ಕರೆ ಮಟ್ಟ',
      dateLabel: 'ದಿನಾಂಕ',
      timeLabel: 'ಸಮಯ',
      contextLabel: 'ಯಾವ ಸಮಯದಲ್ಲಿ ಅಳೆಯಲಾಗಿದೆ?',
      notesLabel: 'ಟಿಪ್ಪಣಿ (ಐಚ್ಛಿಕ)',
      notesPlaceholder: 'ಉದಾ: ಬೆಳಗಿನ ನಡಿಗೆಯ ನಂತರ',
      saveBtn: 'ಅಳತೆ ಉಳಿಸಿ',
      updateBtn: 'ನವೀಕರಿಸಿ',
      cancelBtn: 'ರದ್ದುಮಾಡಿ',
      savedSuccess: 'ಅಳತೆಯನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಉಳಿಸಲಾಗಿದೆ.',
    },
    readingsPage: {
      title: 'ನನ್ನ ಅಳತೆಗಳು',
      searchPlaceholder: 'ಟಿಪ್ಪಣಿ, ದಿನಾಂಕ ಅಥವಾ ಮೌಲ್ಯ ಹುಡುಕಿ...',
      allContexts: 'ಎಲ್ಲಾ ಸಂದರ್ಭಗಳು',
      exportCsv: 'CSV ರಫ್ತು',
      importCsv: 'CSV ಆಮದು',
      noMatches: 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಯಾವುದೇ ಅಳತೆಗಳು ಸಿಗಲಿಲ್ಲ.',
      edit: 'ತಿದ್ದು',
      delete: 'ಅಳಿಸು',
      confirmDeleteTitle: 'ಅಳತೆಯನ್ನು ಅಳಿಸಬೇಕೆ?',
      confirmDeleteBody: 'ಈ ಅಳತೆಯನ್ನು ನಿಮ್ಮ ಸಾಧನದಿಂದ ಶಾಶ್ವತವಾಗಿ ತೆಗೆದುಹಾಕಲಾಗುತ್ತದೆ.',
      confirmDeleteBtn: 'ಹೌದು, ಅಳಿಸಿ',
    },
    analysisPage: {
      title: 'ನನ್ನ MATLAB ವಿಶ್ಲೇಷಣೆ',
      subtitle: 'ಕೆಳಗಿನ ಎಲ್ಲಾ ಅಂಕಿಅಂಶಗಳು MATLAB ನಿಂದ ಲೆಕ್ಕಹಾಕಲ್ಪಟ್ಟಿವೆ.',
      periodLabel: 'ವಿಶ್ಲೇಷಣಾ ಅವಧಿ',
      daysLabel: 'ದಿನಗಳು',
      reRunMatlab: 'MATLAB ವಿಶ್ಲೇಷಣೆ ನಡೆಸಿ',
    },
    reportsPage: {
      title: 'ವಿಶ್ಲೇಷಣಾ ವರದಿಗಳು',
      subtitle: 'MATLAB ವಿಶ್ಲೇಷಣೆಯ ಆಧಾರದ ಮೇಲೆ ವರದಿಗಳನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
      downloadPdf: 'PDF ವರದಿ ಡೌನ್‌ಲೋಡ್',
      downloadCsv: 'CSV ಡೇಟಾ ಡೌನ್‌ಲೋಡ್',
      disclaimer:
        'ಸೂಚನೆ: ಈ ವರದಿಯು ವೈಯಕ್ತಿಕ ಮಾಹಿತಿಗಾಗಿ ಮಾತ್ರ. ಇದು ವೈದ್ಯಕೀಯ ಸಲಹೆ ಅಥವಾ ಚಿಕಿತ್ಸೆಗೆ ಪರ್ಯಾಯವಲ್ಲ.',
      selectedPeriod: 'ಆಯ್ಕೆ ಮಾಡಿದ ಅವಧಿ',
      selectedUnit: 'ಅಳತೆ ಘಟಕ',
    },
    settingsPage: {
      title: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು ಮತ್ತು ಗೌಪ್ಯತೆ',
      profileSection: 'ವೈಯಕ್ತಿಕ ವಿವರ (ಐಚ್ಛಿಕ)',
      displayName: 'ಹೆಸರು',
      age: 'ವಯಸ್ಸು',
      unit: 'ಅಳತೆ ಘಟಕ',
      targetSection: 'ವೈದ್ಯರು ನೀಡಿದ ಗುರಿ ವ್ಯಾಪ್ತಿ',
      targetNote:
        'GlucoSakhi ಸ್ವತಃ ವೈದ್ಯಕೀಯ ಗುರಿಗಳನ್ನು ನಿರ್ಧರಿಸುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರು ನೀಡಿದ ವ್ಯಾಪ್ತಿಯನ್ನು ನಮೂದಿಸಿ.',
      targetLow: 'ಕನಿಷ್ಠ ಗುರಿ',
      targetHigh: 'ಗರಿಷ್ಠ ಗುರಿ',
      applyDemoTarget: 'ಡೆಮೊ ಗುರಿ ಬಳಸಿ (70–180 mg/dL)',
      clearTarget: 'ಗುರಿ ತೆರವುಗೊಳಿಸಿ',
      accessibilitySection: 'ಸುಲಭ ಬಳಕೆ ಮತ್ತು ಧ್ವನಿ',
      textSize: 'ಅಕ್ಷರ ಗಾತ್ರ',
      normal: 'ಸಾಮಾನ್ಯ',
      large: 'ದೊಡ್ಡದು',
      voiceEnabled: 'ಧ್ವನಿ ವಿವರಣೆ ಸಕ್ರಿಯಗೊಳಿಸಿ (ಸರಳ ಮೋಡ್)',
      dataSection: 'ಸ್ಥಳೀಯ ಬ್ಯಾಕಪ್ ಮತ್ತು ಮರುಸ್ಥಾಪನೆ',
      backupJson: 'JSON ಬ್ಯಾಕಪ್ ಡೌನ್‌ಲೋಡ್',
      restoreJson: 'JSON ಬ್ಯಾಕಪ್ ಮರುಸ್ಥಾಪಿಸಿ',
      deleteAll: 'ಎಲ್ಲಾ ಡೇಟಾ ಅಳಿಸಿ',
      deleteAllConfirm: 'ಎಲ್ಲಾ ಸ್ಥಳೀಯ ಅಳತೆಗಳು ಮತ್ತು ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ಖಚಿತವೇ?',
      savedNotice: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ.',
    },
  },
};
