// Real Groq Orpheus English TTS voices (canopylabs/orpheus-v1-english).
// Hindi / Devanagari replies use the browser's hi-IN speechSynthesis voice,
// because Groq's Orpheus models only support English and Arabic.

export const VOICES = [
  {
    id: 'Hannah',
    label: 'Hannah',
    accent: 'Orpheus · Female',
    description: 'Warm, natural English voice for customer support',
    sample: 'Namaste! I am Aria from Aura Skincare. How may I help you today?',
  },
  {
    id: 'Austin',
    label: 'Austin',
    accent: 'Orpheus · Male',
    description: 'Calm, clear, professional English voice',
    sample: 'Hello, I am Aria from Aura Skincare. Let me help with your order.',
  },
  {
    id: 'Diana',
    label: 'Diana',
    accent: 'Orpheus · Female',
    description: 'Bright, friendly English voice',
    sample: 'Hi there! I am Aria from Aura Skincare. What can I do for you?',
  },
];

export const GROQ_VOICE_IDS = {
  Hannah: 'hannah',
  Austin: 'austin',
  Diana: 'diana',
};

export function pickBrowserVoice(preferredId, lang = 'en-IN') {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const target = lang.startsWith('hi') ? 'hi' : 'en';
  const exact = voices.find((v) => v.lang?.toLowerCase() === lang.toLowerCase());
  const byLang = voices.find((v) => v.lang?.toLowerCase().startsWith(target));
  return exact || byLang || voices[0] || null;
}

export function browserSpeak(text, { voice, rate = 1, lang = 'en-IN', onStart, onEnd, onError } = {}) {
  if (!('speechSynthesis' in window)) {
    onError?.(new Error('Browser speech synthesis is not supported'));
    return null;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const chosen = pickBrowserVoice(voice, lang);
  if (chosen) utter.voice = chosen;
  utter.lang = lang;
  utter.rate = rate;
  utter.onstart = onStart;
  utter.onend = onEnd;
  utter.onerror = onError;
  window.speechSynthesis.speak(utter);
  return utter;
}
