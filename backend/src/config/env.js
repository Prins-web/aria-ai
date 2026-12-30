import dotenv from 'dotenv';

dotenv.config();

export const GROQ_BASE = 'https://api.groq.com/openai/v1';

const PLACEHOLDERS = new Set([
  '',
  'your-groq-api-key',
  'groq_api_key_here',
  'groq api key here',
  'gsk_...',
  'gsk_xxxxxxxxxxxxxxxxxxxx',
]);

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  groqSttModel: process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo',
  groqTtsModel: process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english',
};

/** Reads the Groq key at request time so UI updates take effect without a restart. */
export const liveGroqKey = () => (process.env.GROQ_API_KEY || env.groqApiKey || '').trim();

export const isRealGroqKey = (key) => !PLACEHOLDERS.has(String(key || '').trim().toLowerCase());

export const hasGroq = () => isRealGroqKey(liveGroqKey());

export const maskGroqKey = (key) => {
  const k = String(key || '').trim();
  if (!isRealGroqKey(k)) return null;
  if (k.length <= 10) return `${k.slice(0, 4)}••••`;
  return `${k.slice(0, 7)}••••••••${k.slice(-4)}`;
};

export const configStatus = () => {
  const key = liveGroqKey();
  return {
    groqConfigured: hasGroq(),
    groqKeyHint: maskGroqKey(key),
    groqBaseUrl: GROQ_BASE,
    groqModel: env.groqModel,
    groqSttModel: env.groqSttModel,
    groqTtsModel: env.groqTtsModel,
    nodeEnv: env.nodeEnv,
  };
};
