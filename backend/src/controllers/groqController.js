import { z } from 'zod';
import { getStore } from '../db/index.js';
import { AppError } from '../utils/errors.js';
import { parseBody } from '../utils/validate.js';
import { transcribeAudio, chatWithTools, synthesizeSpeech } from '../services/groqService.js';
import { GROQ_TOOLS } from '../tools/groqTools.js';
import { saveGroqKey, clearGroqKey } from '../config/groqKey.js';

const transcribeSchema = z.object({
  audio: z.string().min(10),
  mime_type: z.string().default('audio/webm'),
  language: z.enum(['Auto', 'English', 'Hindi', 'Hinglish']).optional(),
});

const chatSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })).max(20).default([]),
  call_id: z.string().max(120).optional(),
});

const speakSchema = z.object({
  text: z.string().min(1).max(2000),
  voice: z.string().max(40).default('Hannah'),
});

const keySchema = z.object({ apiKey: z.string().trim().min(1) });

export function getToolDefinitions(_req, res) {
  res.json({ ok: true, tools: GROQ_TOOLS });
}

/** Saves the Groq key to backend/.env (server-side only) and applies it live. */
export async function putKey(req, res) {
  const { apiKey } = parseBody(keySchema, req.body);
  const result = await saveGroqKey(apiKey);
  res.json({ ok: true, message: 'Groq API key saved to backend/.env.', ...result });
}

export function deleteKey(_req, res) {
  const result = clearGroqKey();
  res.json({ ok: true, message: 'Groq API key removed from backend/.env.', ...result });
}

export async function transcribe(req, res) {
  const input = transcribeSchema.parse(req.body || {});
  const result = await transcribeAudio({
    audioBase64: input.audio,
    mimeType: input.mime_type,
    language: input.language,
  });
  res.json({ ok: true, ...result });
}

export async function chat(req, res) {
  const input = chatSchema.parse(req.body || {});
  const store = getStore();
  const settings = await store.getSettings();
  const { reply, toolsUsed } = await chatWithTools({
    message: input.message,
    history: input.history,
    settings,
    callId: input.call_id,
  });
  if (input.call_id) {
    try {
      await store.appendTranscript({ call_id: input.call_id, role: 'user', text: input.message });
      await store.appendTranscript({ call_id: input.call_id, role: 'assistant', text: reply });
    } catch { /* persistence must never block the reply */ }
  }
  res.json({ ok: true, reply, toolsUsed });
}

export async function speak(req, res) {
  const input = speakSchema.parse(req.body || {});
  // Groq Orpheus English cannot synthesize Devanagari; frontend uses browser hi-IN TTS.
  if (/[\u0900-\u097F]/.test(input.text)) {
    throw new AppError('Devanagari text uses browser Hindi speech synthesis.', 400, 'HINDI_TTS_BROWSER');
  }
  const result = await synthesizeSpeech({ text: input.text, voice: input.voice });
  res.json({ ok: true, ...result });
}
