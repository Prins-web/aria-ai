const BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      signal: options.signal || AbortSignal.timeout(35000),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError') throw new Error('Groq request timed out. Please try again.');
    throw new Error('Cannot reach ARIA backend. Check that the server is running.');
  }
  let data = {};
  try { data = await res.json(); } catch { /* non-json */ }
  if (!res.ok) {
    throw new Error(data?.error?.message || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  status: () => request('/health'),
  analytics: () => request('/analytics'),
  orders: (q = '') => request(`/orders${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  resetOrders: () => request('/orders/reset', { method: 'POST' }),
  calls: (filters = {}) => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
    return request(`/calls${params.toString() ? `?${params}` : ''}`);
  },
  call: (id) => request(`/calls/${encodeURIComponent(id)}`),
  createCall: (payload) => request('/calls', { method: 'POST', body: JSON.stringify(payload) }),
  updateCall: (id, patch) => request(`/calls/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  appendTranscript: (id, entry) => request(`/calls/${encodeURIComponent(id)}/transcripts`, { method: 'POST', body: JSON.stringify(entry) }),
  handoffs: (status) => request(`/handoffs${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  updateHandoffStatus: (id, status) => request(`/handoffs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  settings: () => request('/settings'),
  saveSettings: (payload) => request('/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  resetSettings: () => request('/settings/reset', { method: 'POST' }),

  // Groq voice pipeline (key stays on the Express backend)
  saveGroqKey: (apiKey) => request('/groq/key', { method: 'PUT', body: JSON.stringify({ apiKey }) }),
  clearGroqKey: () => request('/groq/key', { method: 'DELETE' }),
  transcribeAudio: (audio, mimeType = 'audio/webm', language) => request('/groq/transcribe', {
    method: 'POST',
    body: JSON.stringify({ audio, mime_type: mimeType, language }),
  }),
  groqChat: (message, history = [], callId) => request('/groq/chat', {
    method: 'POST',
    body: JSON.stringify({ message, history, call_id: callId }),
  }),
  groqSpeak: (text, voice) => request('/groq/speak', {
    method: 'POST',
    body: JSON.stringify({ text, voice }),
  }),
};
