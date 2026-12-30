import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { env, GROQ_BASE, configStatus, liveGroqKey, maskGroqKey } from './env.js';
import { AppError } from '../utils/errors.js';

const DEFAULT_ENV_FILE = fileURLToPath(new URL('../../.env', import.meta.url));
const LEGACY_KEY_PREFIX = /^(SUPABASE_|LIVEKIT_|SARVAM_|VAPI_|OPENAI_|ANTHROPIC_|GOOGLE_|GEMINI_)/i;
const GROQ_KEY_LINE = /^\s*(?:export\s+)?GROQ_API_KEY\s*=/i;

const envFilePath = () => (process.env.ARIA_ENV_FILE
  ? resolve(process.env.ARIA_ENV_FILE)
  : DEFAULT_ENV_FILE);

function readEnvLines() {
  const file = envFilePath();
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split(/\r?\n/);
}

function writeEnvLines(lines) {
  const file = envFilePath();
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`, { mode: 0o600 });
  renameSync(tmp, file);
}

function setKeyInEnv(key) {
  const lines = readEnvLines()
    .filter((line) => !LEGACY_KEY_PREFIX.test(line.trim()) && !GROQ_KEY_LINE.test(line));
  lines.push(`GROQ_API_KEY=${key}`);
  writeEnvLines(lines);
}

function applyRuntimeKey(key) {
  process.env.GROQ_API_KEY = key;
  env.groqApiKey = key;
}

async function verifyWithGroq(key) {
  try {
    const res = await fetch(`${GROQ_BASE}/models`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 401 || res.status === 403) {
      throw new AppError(
        'Groq rejected this API key. Double-check it or create a new one at https://console.groq.com/keys',
        400,
        'GROQ_KEY_INVALID'
      );
    }
    if (!res.ok) {
      throw new AppError(`Could not verify the Groq key (Groq returned ${res.status}).`, 502, 'GROQ_VERIFY_FAILED');
    }
    return { verified: true, warning: null };
  } catch (err) {
    if (err instanceof AppError) throw err;
    return {
      verified: false,
      warning: 'Key saved to backend/.env, but Groq could not be reached to verify it right now.',
    };
  }
}

export async function saveGroqKey(rawKey) {
  const key = String(rawKey || '').trim();
  if (!/^gsk_[A-Za-z0-9_-]{12,}$/.test(key)) {
    throw new AppError(
      'Enter a valid Groq API key (starts with gsk_). Get one at https://console.groq.com/keys',
      400,
      'INVALID_GROQ_KEY'
    );
  }

  const verification = await verifyWithGroq(key);
  let warning = verification.warning;
  try {
    setKeyInEnv(key);
  } catch {
    // Serverless hosts (e.g. Vercel) have a read-only filesystem.
    warning = 'Key applied for this server instance only. Set GROQ_API_KEY in your hosting environment variables to make it permanent.';
  }
  applyRuntimeKey(key);

  return {
    config: configStatus(),
    keyHint: maskGroqKey(key),
    verified: verification.verified,
    warning,
  };
}

export function clearGroqKey() {
  try {
    const lines = readEnvLines().filter((line) => !GROQ_KEY_LINE.test(line));
    lines.push('GROQ_API_KEY=');
    writeEnvLines(lines);
  } catch { /* read-only host: runtime key below still clears */ }
  applyRuntimeKey('');
  return { config: configStatus(), keyHint: null };
}

export function getGroqKeyStatus() {
  return {
    config: configStatus(),
    keyHint: maskGroqKey(liveGroqKey()),
  };
}
