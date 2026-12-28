import { randomUUID } from 'node:crypto';
import { SEED_ORDERS, DEFAULT_AGENT_SETTINGS } from './seed.js';

const now = () => new Date().toISOString();

function clone(x) { return JSON.parse(JSON.stringify(x)); }

export class MemoryStore {
  constructor() {
    this.reset();
  }

  reset() {
    this.orders = SEED_ORDERS.map((o) => ({ ...clone(o), created_at: now(), updated_at: now() }));
    this.calls = [];
    this.transcripts = [];
    this.handoffs = [];
    this.settings = { ...DEFAULT_AGENT_SETTINGS, updated_at: now() };
    return { ok: true };
  }

  // Orders
  async listOrders({ q } = {}) {
    let items = clone(this.orders);
    if (q) {
      const s = q.toLowerCase();
      items = items.filter((o) =>
        o.order_id.toLowerCase().includes(s) ||
        o.customer_name.toLowerCase().includes(s) ||
        o.product_name.toLowerCase().includes(s) ||
        o.status.toLowerCase().includes(s)
      );
    }
    return items.sort((a, b) => a.order_id.localeCompare(b.order_id));
  }

  async getOrderById(orderId) {
    const o = this.orders.find((x) => x.order_id.toUpperCase() === String(orderId).toUpperCase());
    return o ? clone(o) : null;
  }

  async updateOrderStatus(orderId, status) {
    const o = this.orders.find((x) => x.order_id.toUpperCase() === String(orderId).toUpperCase());
    if (!o) return null;
    o.status = status;
    o.updated_at = now();
    return clone(o);
  }

  // Calls
  async createCall(data) {
    const call = {
      id: data.id || randomUUID(),
      vapi_call_id: data.vapi_call_id || null,
      started_at: data.started_at || now(),
      ended_at: data.ended_at || null,
      duration_seconds: data.duration_seconds ?? null,
      customer_intent: data.customer_intent || null,
      order_id: data.order_id || null,
      verification_status: data.verification_status || 'unverified',
      resolution_status: data.resolution_status || 'open',
      tools_used: data.tools_used || [],
      human_handoff_status: data.human_handoff_status || 'none',
      language: data.language || null,
      customer_sentiment: data.customer_sentiment || null,
      voice_settings: data.voice_settings || null,
      summary: data.summary || null,
      metadata: data.metadata || {},
      created_at: now(),
      updated_at: now(),
    };
    this.calls.unshift(call);
    return clone(call);
  }

  async updateCall(id, patch) {
    const i = this.calls.findIndex((c) => c.id === id || c.vapi_call_id === id);
    if (i === -1) return null;
    this.calls[i] = { ...this.calls[i], ...patch, updated_at: now() };
    return clone(this.calls[i]);
  }

  async getCall(id) {
    const c = this.calls.find((x) => x.id === id || x.vapi_call_id === id);
    return c ? clone(c) : null;
  }

  async listCalls({ q, status, language, intent } = {}) {
    let items = clone(this.calls);
    if (q) {
      const s = q.toLowerCase();
      items = items.filter((c) =>
        (c.id || '').toLowerCase().includes(s) ||
        (c.vapi_call_id || '').toLowerCase().includes(s) ||
        (c.order_id || '').toLowerCase().includes(s) ||
        (c.customer_intent || '').toLowerCase().includes(s) ||
        (c.summary || '').toLowerCase().includes(s)
      );
    }
    if (status) items = items.filter((c) => c.resolution_status === status);
    if (language) items = items.filter((c) => (c.language || '').toLowerCase() === language.toLowerCase());
    if (intent) items = items.filter((c) => (c.customer_intent || '').toLowerCase().includes(intent.toLowerCase()));
    return items.sort((a, b) => (b.started_at || '').localeCompare(a.started_at || ''));
  }

  // Transcripts
  async appendTranscript(entry) {
    const row = {
      id: entry.id || randomUUID(),
      call_id: entry.call_id,
      role: entry.role, // 'user' | 'assistant' | 'system' | 'tool'
      text: entry.text,
      language: entry.language || null,
      timestamp: entry.timestamp || now(),
      meta: entry.meta || {},
      created_at: now(),
    };
    this.transcripts.push(row);
    // also keep a lightweight summary on the call
    return clone(row);
  }

  async listTranscripts(callId) {
    return clone(this.transcripts.filter((t) => t.call_id === callId).sort((a, b) => (a.timestamp || '').localeCompare(b.timestamp || '')));
  }

  // Handoffs
  async createHandoff(data) {
    const row = {
      id: data.id || randomUUID(),
      call_id: data.call_id || null,
      customer_name: data.customer_name || null,
      order_id: data.order_id || null,
      verified: Boolean(data.verified),
      reason: data.reason || 'Customer requested human support',
      summary: data.summary || null,
      status: data.status || 'pending',
      contact: data.contact || null,
      created_at: now(),
      updated_at: now(),
    };
    this.handoffs.unshift(row);
    return clone(row);
  }

  async updateHandoff(id, patch) {
    const i = this.handoffs.findIndex((h) => h.id === id);
    if (i === -1) return null;
    this.handoffs[i] = { ...this.handoffs[i], ...patch, updated_at: now() };
    return clone(this.handoffs[i]);
  }

  async listHandoffs({ status } = {}) {
    let items = clone(this.handoffs);
    if (status) items = items.filter((h) => h.status === status);
    return items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  }

  // Settings
  async getSettings() {
    return clone(this.settings);
  }

  async saveSettings(patch) {
    this.settings = { ...this.settings, ...patch, id: 'default', updated_at: now() };
    return clone(this.settings);
  }

  // Analytics
  async getAnalytics() {
    const calls = this.calls;
    const totalCalls = calls.length;
    const resolvedCalls = calls.filter((c) => c.resolution_status === 'resolved').length;
    const pendingHandoffs = this.handoffs.filter((h) => h.status === 'pending').length;
    const resolutionRate = totalCalls ? Math.round((resolvedCalls / totalCalls) * 100) : 0;

    const intentCounts = {};
    for (const c of calls) {
      const k = (c.customer_intent || 'unknown').trim() || 'unknown';
      intentCounts[k] = (intentCounts[k] || 0) + 1;
    }
    const topIntents = Object.entries(intentCounts)
      .map(([intent, count]) => ({ intent, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const langCounts = {};
    for (const c of calls) {
      const k = (c.language || 'unknown').trim() || 'unknown';
      langCounts[k] = (langCounts[k] || 0) + 1;
    }
    const languageDistribution = Object.entries(langCounts).map(([language, count]) => ({ language, count }));

    // volume by day (last 7 days including today)
    const byDay = {};
    for (const c of calls) {
      const d = (c.started_at || c.created_at || '').slice(0, 10);
      if (!d) continue;
      byDay[d] = (byDay[d] || 0) + 1;
    }
    const volume = Object.entries(byDay)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);

    const recentCalls = clone(calls).slice(0, 8);

    return { totalCalls, resolvedCalls, resolutionRate, pendingHandoffs, topIntents, languageDistribution, volume, recentCalls };
  }
}
