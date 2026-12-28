import { env, hasSupabase, isDemoMode } from '../config/env.js';
import { MemoryStore } from './memoryStore.js';
import { SupabaseStore } from './supabaseStore.js';

let storeInstance;

export function getStore() {
  if (!storeInstance) {
    if (hasSupabase && !isDemoMode()) {
      storeInstance = new SupabaseStore(env.supabaseUrl, env.supabaseServiceRoleKey);
    } else {
      storeInstance = new MemoryStore();
    }
  }
  return storeInstance;
}

export async function checkDbConnection() {
  if (isDemoMode() || !hasSupabase) {
    return { ok: true, mode: 'demo', message: 'In-memory demo store (Supabase not configured)' };
  }
  try {
    const s = getStore();
    const { error } = await s.supabase.from('orders').select('order_id').limit(1);
    if (error) return { ok: false, mode: 'supabase', message: error.message };
    return { ok: true, mode: 'supabase', message: 'Connected to Supabase PostgreSQL' };
  } catch (err) {
    return { ok: false, mode: 'supabase', message: err.message };
  }
}
