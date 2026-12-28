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
  vapiWebhookSecret: process.env.VAPI_WEBHOOK_SECRET || '',
  vapiPrivateKey: process.env.VAPI_PRIVATE_KEY || '',
  vapiServerToolUrl: process.env.VAPI_SERVER_TOOL_URL || '',
  demoModeRaw: (process.env.DEMO_MODE || 'auto').toLowerCase(),
};

export const hasSupabase = Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);

export const isDemoMode = () => {
  if (env.demoModeRaw === 'true') return true;
  if (env.demoModeRaw === 'false') return false;
  // auto
  return !hasSupabase;
};

export const configStatus = () => ({
  supabaseConfigured: hasSupabase,
  demoMode: isDemoMode(),
  vapiWebhookSecretConfigured: Boolean(env.vapiWebhookSecret),
  vapiPrivateKeyConfigured: Boolean(env.vapiPrivateKey),
  nodeEnv: env.nodeEnv,
});
