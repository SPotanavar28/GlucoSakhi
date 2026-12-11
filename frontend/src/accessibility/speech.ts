import { GlucoseUnit, Language } from '../types/glucosakhi';

export interface SpeechResult {
  started: boolean;
  voiceFound: boolean;
  reason?: string;
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  return window.speechSynthesis.getVoices();
}

export function buildReadingExplanationText(params: {
  language: Language;
  valueDisplay: string;
  unit: GlucoseUnit;
  status: 'within' | 'above' | 'below' | 'unconfigured' | 'empty';
  lowDisplay?: string;
  highDisplay?: string;
  trendClassification?: string;
}): string {
  const { language, valueDisplay, unit, status, lowDisplay, highDisplay, trendClassification } = params;
  const spokenUnit = unit === 'mg/dL' ? (language === 'kn' ? 'ಎಂ ಜಿ ಪರ್ ಡಿ ಎಲ್' : 'milligrams per deciliter') : 'millimoles per liter';

  if (language === 'kn') {
    let statusMsg = '';
    if (status === 'within') {
      statusMsg =
        lowDisplay && highDisplay
          ? `ಇದು ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿ ${lowDisplay} ರಿಂದ ${highDisplay} ರ ಒಳಗಿದೆ.`
          : 'ಇದು ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿಯ ಒಳಗಿದೆ.';
    } else if (status === 'above') {
      statusMsg =
        lowDisplay && highDisplay
          ? `ಇದು ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿ ${lowDisplay} ರಿಂದ ${highDisplay} ಕ್ಕಿಂತ ಹೆಚ್ಚಾಗಿದೆ.`
          : 'ಇದು ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿಗಿಂತ ಹೆಚ್ಚಾಗಿದೆ.';
    } else if (status === 'below') {
      statusMsg =
        lowDisplay && highDisplay
          ? `ಇದು ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿ ${lowDisplay} ರಿಂದ ${highDisplay} ಕ್ಕಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.`
          : 'ಇದು ನಿಮ್ಮ ನಿಗದಿತ ಗುರಿ ವ್ಯಾಪ್ತಿಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.';
    } else {
      statusMsg = 'ಗುರಿ ವ್ಯಾಪ್ತಿಯನ್ನು ಇನ್ನೂ ಸೆಟ್ ಮಾಡಲಾಗಿಲ್ಲ.';
    }

    let trendMsg = '';
    if (trendClassification === 'Stable') {
      trendMsg = ' ನಿಮ್ಮ ಇತ್ತೀಚಿನ ಅಳತೆಗಳು ಸ್ಥಿರವಾಗಿವೆ.';
    } else if (trendClassification === 'Increasing') {
      trendMsg = ' ಇತ್ತೀಚೆಗೆ ನಿಮ್ಮ ಅಳತೆಗಳು ಹೆಚ್ಚಾಗುತ್ತಿರುವುದು ಕಂಡುಬಂದಿದೆ.';
    } else if (trendClassification === 'Decreasing') {
      trendMsg = ' ಇತ್ತೀಚೆಗೆ ನಿಮ್ಮ ಅಳತೆಗಳು ಕಡಿಮೆಯಾಗುತ್ತಿರುವುದು ಕಂಡುಬಂದಿದೆ.';
    }

    return `ನಿಮ್ಮ ಇತ್ತೀಚಿನ ರಕ್ತದ ಸಕ್ಕರೆ ಅಳತೆ ${valueDisplay} ${spokenUnit}. ${statusMsg}${trendMsg}`;
  }

  let statusMsg = '';
  if (status === 'within') {
    statusMsg =
      lowDisplay && highDisplay
        ? `This is within your configured target range of ${lowDisplay} to ${highDisplay}.`
        : 'This is within your configured target range.';
  } else if (status === 'above') {
    statusMsg =
      lowDisplay && highDisplay
        ? `This is above your configured target range of ${lowDisplay} to ${highDisplay}.`
        : 'This is above your configured target range.';
  } else if (status === 'below') {
    statusMsg =
      lowDisplay && highDisplay
        ? `This is below your configured target range of ${lowDisplay} to ${highDisplay}.`
        : 'This is below your configured target range.';
  } else {
    statusMsg = 'Your target range is not configured yet.';
  }

  let trendMsg = '';
  if (trendClassification === 'Stable') {
    trendMsg = ' Your recent readings have remained fairly steady.';
  } else if (trendClassification === 'Increasing') {
    trendMsg = ' Your readings have generally increased during this period.';
  } else if (trendClassification === 'Decreasing') {
    trendMsg = ' Your readings have generally decreased during this period.';
  }

  return `Your latest blood glucose reading is ${valueDisplay} ${spokenUnit}. ${statusMsg}${trendMsg}`;
}

export function speakText(
  text: string,
  language: Language,
  rate = 0.95,
  onEnd?: () => void
): SpeechResult {
  if (!isSpeechSupported()) {
    return {
      started: false,
      voiceFound: false,
      reason: 'SpeechSynthesis API is not supported in this browser.',
    };
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === 'kn' ? 'kn-IN' : 'en-IN';
  utterance.rate = Math.min(1.5, Math.max(0.6, rate));

  const voices = getAvailableVoices();
  const targetPrefix = language === 'kn' ? 'kn' : 'en';
  const matchingVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith(`${targetPrefix}-in`)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));

  if (matchingVoice) {
    utterance.voice = matchingVoice;
  }

  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }

  window.speechSynthesis.speak(utterance);
  return {
    started: true,
    voiceFound: Boolean(matchingVoice),
    reason:
      language === 'kn' && !matchingVoice
        ? 'No dedicated Kannada voice was found on this device; using system default speech engine.'
        : undefined,
  };
}
