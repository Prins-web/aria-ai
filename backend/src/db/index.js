import { MemoryStore } from './memoryStore.js';

let storeInstance;

export function getStore() {
  if (!storeInstance) storeInstance = new MemoryStore();
  return storeInstance;
}

export async function checkDbConnection() {
  return {
    ok: true,
    mode: 'memory',
    message: 'In-memory store — GROQ_API_KEY is the only key required',
  };
}
