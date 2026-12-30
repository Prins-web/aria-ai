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

// Preferred female voices in priority order (macOS, Chrome, Windows, Edge).
const FEMALE_VOICE_ORDER = [
  'samantha', 'google uk english female', 'google us english', 'victoria', 'karen',
  'moira', 'tessa', 'fiona', 'zira', 'aria', 'jenny', 'serena', 'allison', 'ava',
  'susan', 'kathy', 'flo (english', 'sandy (english', 'shelley (english',
  'lekha', 'google हिन्दी', 'priya', 'meera', 'neerja', 'swara',
];
const HINDI_FEMALE_ORDER = [
  'google हिन्दी', 'google hindi', 'lekha', 'priya', 'meera', 'neerja', 'swara',
  'anu', 'kavya', 'raveena', 'smita', 'vaani', 'madhur', 'aditi', 'shruti', 'nisha', 'rekha',
];
const MALE_OR_NOVELTY = /david|mark|alex|daniel|fred|rishi|neel|hemant|rohan|amit|abhinav|prabhat|arthur|tom|raj|aaron|guy|eddy|reed|rocko|ralph|albert|junior|grandpa|bad news|good news|bubbles|cellos|whisper|zarvox|bells|boing|jester|organ|superstar|trinoids|wobble|grandma|bahh|google uk english male/i;

function voiceScore(voice, lang) {
  const name = String(voice.name || '').toLowerCase();
  const vlang = String(voice.lang || '').toLowerCase();
  let score = 0;
  if (vlang === lang.toLowerCase()) score += 20;
  else if (vlang.startsWith(lang.split('-')[0])) score += 10;
  const femaleOrder = lang.startsWith('hi') ? HINDI_FEMALE_ORDER : FEMALE_VOICE_ORDER;
  const rank = femaleOrder.findIndex((n) => name.includes(n));
  if (rank >= 0) score += 200 - rank;
  else if (/female|samantha|karen|victoria|moira|tessa|fiona|zira|lekha|priya|meera/i.test(name)) score += 80;
  if (MALE_OR_NOVELTY.test(name)) score -= 150;
  return score;
}

/** Always prefers a natural female voice for Aria (English/Indian/Hindi). */
export function pickBrowserVoice(_preferredId, lang = 'en-IN') {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const target = lang.startsWith('hi') ? 'hi' : 'en';
  const pool = voices.filter((v) => String(v.lang || '').toLowerCase().startsWith(target));
  const candidates = pool.length ? pool : voices;
  return candidates.reduce((best, v) => (voiceScore(v, lang) > voiceScore(best, lang) ? v : best), candidates[0]);
}

/** Returns a real Hindi voice only (never an English voice reading Devanagari). */
export function pickHindiFemaleVoice() {
  if (!('speechSynthesis' in window)) return null;
  const hindi = (window.speechSynthesis.getVoices() || [])
    .filter((v) => String(v.lang || '').toLowerCase().startsWith('hi'));
  if (!hindi.length) return null;
  return hindi.reduce((best, v) => (voiceScore(v, 'hi-IN') > voiceScore(best, 'hi-IN') ? v : best), hindi[0]);
}

/** Name of the female browser voice Aria will use (for UI display). */
export function getBrowserVoiceName(lang = 'en-IN') {
  if (lang.startsWith('hi')) {
    const hv = pickHindiFemaleVoice();
    return hv ? hv.name : 'No Hindi voice (romanized female fallback)';
  }
  return pickBrowserVoice(null, lang)?.name || 'Browser female voice';
}

const DEVANAGARI_MAP = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ii', 'उ': 'u', 'ऊ': 'uu', 'ऋ': 'ri',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', '़': '',
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng', 'च': 'ch', 'छ': 'chh',
  'ज': 'j', 'झ': 'jh', 'ञ': 'ny', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b',
  'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh',
  'स': 's', 'ह': 'h', 'ळ': 'l', 'क्ष': 'ksh', 'त्र': 'tr', 'ज्ञ': 'gyan',
  'ा': 'a', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'ृ': 'ri', 'े': 'e', 'ै': 'ai',
  'ो': 'o', 'ौ': 'au', '्': '', 'ं': 'n', 'ँ': 'n', 'ः': 'h',
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

/**
 * Removes punctuation that some browser TTS engines read aloud as
 * "full stop", "exclamation mark", "comma", etc. instead of pausing.
 */
export function cleanForSpeech(text, hindi = false) {
  return String(text || '')
    .replace(/₹/g, hindi ? ' रुपये ' : ' rupees ')
    .replace(/[।॥.!?;,:'"()[\]{}<>\/\\|_*`#~@^&+=—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Fallback when the browser has no Hindi voice: speak romanized Hindi with a female English voice. */
export function transliterateHindi(text) {
  const s = String(text || '');
  const has = (k) => Object.prototype.hasOwnProperty.call(DEVANAGARI_MAP, k);
  let out = '';
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const pair = s.slice(i, i + 2);
    if (has(pair)) { out += DEVANAGARI_MAP[pair]; i += 1; continue; }
    if (has(ch)) {
      out += DEVANAGARI_MAP[ch];
      // Halant removes the previous consonant's inherent 'a'.
      if (ch === '्' && out.endsWith('a')) out = out.slice(0, -1);
      continue;
    }
    out += ch === '।' ? '.' : ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function browserSpeak(text, {
  voice, rate = 1, lang = 'en-IN', onStart, onEnd, onError, cancelBefore = true,
} = {}) {
  if (!('speechSynthesis' in window)) {
    onError?.(new Error('Browser speech synthesis is not supported'));
    return null;
  }
  if (cancelBefore) window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const chosen = pickBrowserVoice(voice, lang);
  if (chosen) {
    utter.voice = chosen;
    // Keep utterance language aligned with the actual voice, or engines may cut it off.
    utter.lang = chosen.lang || lang;
  } else {
    utter.lang = lang;
  }
  utter.rate = rate;
  utter.onstart = onStart;
  utter.onend = onEnd;
  utter.onerror = onError;
  window.speechSynthesis.speak(utter);
  return utter;
}

function waitForVoices(timeoutMs = 150) {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  if ((window.speechSynthesis.getVoices() || []).length) return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', finish);
      resolve();
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', finish);
    setTimeout(finish, timeoutMs);
  });
}

/** Splits a reply into short sentences so long utterances never stall or get cut. */
export function splitSpeechSentences(text, maxChars = 180) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const pieces = cleaned.match(/[^.!?।]+[.!?।]*\s*/g) || [cleaned];
  const chunks = [];
  let current = '';
  for (const raw of pieces) {
    const piece = raw.trim();
    if (!piece) continue;
    if (piece.length > maxChars) {
      if (current) { chunks.push(current); current = ''; }
      const words = piece.split(' ');
      for (const w of words) {
        if ((current + ' ' + w).trim().length > maxChars) {
          if (current) chunks.push(current);
          current = w;
        } else {
          current = `${current} ${w}`.trim();
        }
      }
      continue;
    }
    if ((current + ' ' + piece).trim().length > maxChars) {
      chunks.push(current);
      current = piece;
    } else {
      current = `${current} ${piece}`.trim();
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [cleaned];
}

let activeFinish = null;

/** Cancels speech and immediately resolves any pending speakWithBrowser() call. */
export function cancelBrowserSpeech() {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
  activeFinish?.(false);
}

/**
 * Browser TTS that plays the COMPLETE utterance and always resolves.
 * - No cancel() between sentences (Chrome drops queued speech when cancelled repeatedly).
 * - No early "onstart" timeout (a slow voice start used to cut sentences off).
 * - resume() keepalive prevents Chrome's long-utterance stall.
 */
export async function speakWithBrowser(text, {
  voice, rate = 1, lang = 'en-IN', cancelBefore = true,
} = {}) {
  if (!('speechSynthesis' in window) || !text) return;
  await waitForVoices();
  const words = String(text).trim().split(/\s+/).length;
  const estimated = Math.max(7000, Math.min(45000, words * 650 / Math.max(0.6, rate) + 5000));

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const retry = await new Promise((resolve) => {
      const synth = window.speechSynthesis;
      let done = false;
      let shouldRetry = false;
      let utter = null;
      const finish = (cancel = false) => {
        if (done) return;
        done = true;
        if (activeFinish === finish) activeFinish = null;
        clearInterval(keepAlive);
        clearTimeout(hardTimer);
        if (utter) { utter.onend = null; utter.onerror = null; }
        if (cancel) { try { synth.cancel(); } catch { /* ignore */ } }
        resolve(shouldRetry);
      };
      const keepAlive = setInterval(() => {
        if (!done && synth.speaking) {
          try { synth.resume(); } catch { /* ignore */ }
        }
      }, 3000);
      const hardTimer = setTimeout(() => finish(true), estimated);
      activeFinish = finish;

      try {
        if (cancelBefore && attempt === 0) synth.cancel();
        // Chrome occasionally ignores speak() immediately after cancel().
        setTimeout(() => {
          if (done) return;
          utter = browserSpeak(text, {
            voice,
            rate,
            lang,
            cancelBefore: cancelBefore && attempt === 0,
            onEnd: () => finish(false),
            onError: (e) => {
              const code = String(e?.error || '');
              if (attempt < 2 && /audio-busy|synthesis-failed|network|interrupted/i.test(code)) {
                shouldRetry = true;
                finish(true);
              } else {
                finish(false);
              }
            },
          });
          if (!utter) finish(false);
        }, cancelBefore && attempt === 0 ? 30 : 0);
      } catch {
        finish(false);
      }
    });
    if (!retry) return;
    await new Promise((r) => setTimeout(r, 250));
  }
}
