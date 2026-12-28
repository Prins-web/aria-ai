import dotenv from 'dotenv';

dotenv.config();

const bool = (v, fallback = false) => {
  if (v === undefined || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
};

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  groqSttModel: process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo',
  groqTtsModel: process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english',
  demoModeRaw: (process.env.DEMO_MODE || 'auto').toLowerCase(),
};

export const hasSupabase = Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
export const hasGroq = Boolean(env.groqApiKey);

export const isDemoMode = () => {
  if (env.demoModeRaw === 'true') return true;
  if (env.demoModeRaw === 'false') return false;
  // auto
  return !hasSupabase;
};

export const configStatus = () => ({
  groqConfigured: hasGroq,
  groqModel: env.groqModel,
  groqSttModel: env.groqSttModel,
  groqTtsModel: env.groqTtsModel,
  supabaseConfigured: hasSupabase,
  demoMode: isDemoMode(),
  nodeEnv: env.nodeEnv,
});
