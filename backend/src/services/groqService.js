import { env, GROQ_BASE, liveGroqKey, hasGroq } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { buildSystemPrompt } from './ariaPrompt.js';
import { GROQ_TOOLS, executeTool } from '../tools/groqTools.js';

const TTS_CHAR_LIMIT = 200; // Groq Orpheus hard limit per request

let fetchImpl = globalThis.fetch;
/** Test hook: inject a mock fetch without hitting the real Groq API. */
export function setGroqFetch(fn) {
  fetchImpl = fn || globalThis.fetch;
}

function requireGroq() {
  if (!hasGroq()) {
    throw new AppError(
      'GROQ_API_KEY is not configured on the backend. Paste your Groq key in Settings or add it to backend/.env to enable voice.',
      503,
      'GROQ_NOT_CONFIGURED'
    );
  }
}

async function groqRequest(path, { body, multipart = false, timeoutMs = 30000 } = {}) {
  requireGroq();
  const headers = { Authorization: `Bearer ${liveGroqKey()}` };
  if (!multipart) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetchImpl(`${GROQ_BASE}${path}`, {
      method: 'POST',
      headers,
      body: multipart ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new AppError(`Groq API request failed: ${err.message}`, 502, 'GROQ_NETWORK_ERROR');
  }

  if (!response.ok) {
    let detail = `Groq API returned ${response.status}`;
    try {
      const data = await response.json();
      detail = data?.error?.message || detail;
    } catch { /* non-json error */ }
    throw new AppError(`Groq API error: ${detail}`, 502, 'GROQ_API_ERROR');
  }
  return response;
}

const MIME_EXT = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
};

/** Groq Whisper multilingual STT (English, Hindi, Hinglish). */
export async function transcribeAudio({ audioBase64, mimeType = 'audio/webm', language }) {
  const raw = String(audioBase64 || '').replace(/^data:audio\/[^;]+;base64,/, '');
  if (!raw) throw new AppError('No audio data provided.', 400, 'EMPTY_AUDIO');
  const buffer = Buffer.from(raw, 'base64');
  if (buffer.length > 20 * 1024 * 1024) {
    throw new AppError('Audio clip is too large (max 20 MB).', 413, 'AUDIO_TOO_LARGE');
  }
  const ext = MIME_EXT[mimeType.split(';')[0].toLowerCase()] || 'webm';
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), `aria-voice.${ext}`);
  form.append('model', env.groqSttModel);
  form.append('response_format', 'json');
  form.append('temperature', '0');
  form.append('prompt', 'Aura Skincare customer support call in Hindi, English and Hinglish. Order IDs like ORD-101, ORD-103 and 4-digit phone verification codes like 4321 must be written exactly as digits. Common words: ऑर्डर, पता, फ़ोन, डिलीवरी, रिटर्न, कैंसल, नमस्ते, कृपया, धन्यवाद.');
  if (language && language !== 'Auto') {
    form.append('language', language === 'Hindi' ? 'hi' : 'en');
  }
  const res = await groqRequest('/audio/transcriptions', { body: form, multipart: true });
  const data = await res.json();
  return { text: String(data.text || '').trim() };
}

function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
}

/**
 * Groq chat completion with authoritative server-side tool execution loop.
 * The LLM never mutates orders directly; it can only request the 3 defined tools.
 */
export async function chatWithTools({ message, history = [], settings = {}, callId }) {
  const userText = String(message || '').trim();
  if (!userText) throw new AppError('Message is required.', 400, 'EMPTY_MESSAGE');

  const messages = [
    { role: 'system', content: buildSystemPrompt(settings) },
    ...cleanHistory(history),
    { role: 'user', content: userText },
  ];
  const toolsUsed = [];

  for (let round = 0; round < 4; round += 1) {
    const body = {
      model: env.groqModel,
      messages,
      tools: GROQ_TOOLS,
      tool_choice: 'auto',
      temperature: 0.4,
      max_completion_tokens: 350,
    };
    // gpt-oss reasoning models burn extra latency on medium/high effort by default.
    if (env.groqModel.startsWith('openai/gpt-oss-')) body.reasoning_effort = 'low';
    const res = await groqRequest('/chat/completions', { body });
    const data = await res.json();
    const choice = data.choices?.[0]?.message;
    if (!choice) throw new AppError('Groq returned an empty response.', 502, 'GROQ_EMPTY_RESPONSE');

    if (Array.isArray(choice.tool_calls) && choice.tool_calls.length > 0) {
      messages.push({ role: 'assistant', content: choice.content || null, tool_calls: choice.tool_calls });
      for (const tc of choice.tool_calls) {
        const name = tc.function?.name;
        let args = {};
        try { args = JSON.parse(tc.function?.arguments || '{}'); } catch { args = {}; }
        let result;
        try {
          result = await executeTool(name, { ...args, call_id: callId });
        } catch (err) {
          result = { success: false, code: 'TOOL_ERROR', message: err.message };
        }
        if (name && !toolsUsed.includes(name)) toolsUsed.push(name);
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          name,
          content: JSON.stringify(result),
        });
      }
      continue;
    }

    const reply = String(choice.content || '').trim();
    if (!reply) throw new AppError('Groq returned an empty reply.', 502, 'GROQ_EMPTY_RESPONSE');
    return { reply, toolsUsed };
  }
  throw new AppError('Groq tool loop exceeded the maximum number of steps.', 502, 'GROQ_TOOL_LOOP');
}

/** Splits text at sentence/word boundaries so every chunk is <= 200 characters. */
export function splitSpeechChunks(text, limit = TTS_CHAR_LIMIT) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const pieces = cleaned.match(/[^.!?।]+[.!?।]*\s*/g) || [cleaned];
  const chunks = [];
  let current = '';
  for (const piece of pieces) {
    const p = piece.trim();
    if (!p) continue;
    if (p.length > limit) {
      if (current) { chunks.push(current.trim()); current = ''; }
      const words = p.split(' ');
      for (const w of words) {
        if ((current + ' ' + w).trim().length > limit) {
          if (current) chunks.push(current.trim());
          current = w.slice(0, limit);
        } else {
          current = `${current} ${w}`.trim();
        }
      }
      continue;
    }
    if ((current + ' ' + p).trim().length > limit) {
      chunks.push(current.trim());
      current = p;
    } else {
      current = `${current} ${p}`.trim();
    }
  }
  if (current) chunks.push(current.trim());
  return chunks;
}

const GROQ_VOICE_IDS = new Set(['hannah', 'austin', 'diana', 'autumn', 'daniel', 'troy']);

/** Groq Orpheus English TTS; returns base64 WAV chunks (max 200 input chars each). */
export async function synthesizeSpeech({ text, voice = 'Hannah' }) {
  const voiceId = String(voice || 'hannah').toLowerCase();
  const selected = GROQ_VOICE_IDS.has(voiceId) ? voiceId : 'hannah';
  const chunks = splitSpeechChunks(text, TTS_CHAR_LIMIT);
  if (!chunks.length) throw new AppError('No text to speak.', 400, 'EMPTY_TEXT');

  const audioChunks = [];
  for (const chunk of chunks) {
    const res = await groqRequest('/audio/speech', {
      body: {
        model: env.groqTtsModel,
        input: chunk,
        voice: selected,
        response_format: 'wav',
      },
    });
    const buf = Buffer.from(await res.arrayBuffer());
    audioChunks.push(buf.toString('base64'));
  }
  return { voice: selected, chunks: audioChunks };
}
