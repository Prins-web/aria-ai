import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { SEED_ORDERS, DEFAULT_AGENT_SETTINGS } from './seed.js';

const now = () => new Date().toISOString();

export class SupabaseStore {
  constructor(url, serviceRoleKey) {
    this.supabase = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async reset() {
    // Restore the 6 seed orders (upsert) and clear demo-generated rows.
    const { error: delCallsErr } = await this.supabase.from('call_transcripts').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (delCallsErr) throw delCallsErr;
    const { error: delHandoffErr } = await this.supabase.from('handoffs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (delHandoffErr) throw delHandoffErr;
    const { error: delCallErr } = await this.supabase.from('calls').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (delCallErr) throw delCallErr;

    // reset orders to seed state
    const { error: delOrdersErr } = await this.supabase.from('orders').delete().neq('order_id', '');
    if (delOrdersErr) throw delOrdersErr;
    const rows = SEED_ORDERS.map((o) => ({ ...o, updated_at: now() }));
    const { error: insErr } = await this.supabase.from('orders').insert(rows);
    if (insErr) throw insErr;

    const { error: settingsErr } = await this.supabase
      .from('agent_settings')
      .upsert({ ...DEFAULT_AGENT_SETTINGS, updated_at: now() }, { onConflict: 'id' });
    if (settingsErr) throw settingsErr;

    return { ok: true };
  }

  async listOrders({ q } = {}) {
    let query = this.supabase.from('orders').select('*').order('order_id');
    const { data, error } = await query;
    if (error) throw error;
    let items = data || [];
    if (q) {
      const s = q.toLowerCase();
      items = items.filter((o) =>
        o.order_id.toLowerCase().includes(s) ||
        o.customer_name.toLowerCase().includes(s) ||
        o.product_name.toLowerCase().includes(s) ||
        (o.status || '').toLowerCase().includes(s)
      );
    }
    return items;
  }

  async getOrderById(orderId) {
    const { data, error } = await this.supabase
      .from('orders')
      .select('*')
      .ilike('order_id', orderId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async updateOrderStatus(orderId, status) {
    const { data, error } = await this.supabase
      .from('orders')
      .update({ status, updated_at: now() })
      .ilike('order_id', orderId)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async createCall(data) {
    const row = {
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
      updated_at: now(),
    };
    const { data: inserted, error } = await this.supabase.from('calls').insert(row).select('*').single();
    if (error) throw error;
    return inserted;
  }

  async updateCall(id, patch) {
    // id may be internal id or vapi_call_id
    let query = this.supabase.from('calls').update({ ...patch, updated_at: now() });
    // try by id first
    let { data, error } = await query.eq('id', id).select('*').maybeSingle();
    if (error) throw error;
    if (data) return data;
    ({ data, error } = await this.supabase.from('calls').update({ ...patch, updated_at: now() }).eq('vapi_call_id', id).select('*').maybeSingle());
    if (error) throw error;
    return data;
  }

  async getCall(id) {
    let { data, error } = await this.supabase.from('calls').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (data) return data;
    ({ data, error } = await this.supabase.from('calls').select('*').eq('vapi_call_id', id).maybeSingle());
    if (error) throw error;
    return data;
  }

  async listCalls({ q, status, language, intent } = {}) {
    let query = this.supabase.from('calls').select('*').order('started_at', { ascending: false }).limit(200);
    if (status) query = query.eq('resolution_status', status);
    if (language) query = query.ilike('language', language);
    const { data, error } = await query;
    if (error) throw error;
    let items = data || [];
    if (intent) items = items.filter((c) => (c.customer_intent || '').toLowerCase().includes(intent.toLowerCase()));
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
    return items;
  }

  async appendTranscript(entry) {
    const row = {
      id: entry.id || randomUUID(),
      call_id: entry.call_id,
      role: entry.role,
      text: entry.text,
      language: entry.language || null,
      timestamp: entry.timestamp || now(),
      meta: entry.meta || {},
    };
    const { data, error } = await this.supabase.from('call_transcripts').insert(row).select('*').single();
    if (error) throw error;
    return data;
  }

  async listTranscripts(callId) {
    const { data, error } = await this.supabase
      .from('call_transcripts')
      .select('*')
      .eq('call_id', callId)
      .order('timestamp', { ascending: true });
    if (error) throw error;
    return data || [];
  }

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
      updated_at: now(),
    };
    const { data: inserted, error } = await this.supabase.from('handoffs').insert(row).select('*').single();
    if (error) throw error;
    return inserted;
  }

  async updateHandoff(id, patch) {
    const { data, error } = await this.supabase.from('handoffs').update({ ...patch, updated_at: now() }).eq('id', id).select('*').maybeSingle();
    if (error) throw error;
    return data;
  }

  async listHandoffs({ status } = {}) {
    let query = this.supabase.from('handoffs').select('*').order('created_at', { ascending: false });
    if (status) query = query.eq('status', status);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async getSettings() {
    const { data, error } = await this.supabase.from('agent_settings').select('*').eq('id', 'default').maybeSingle();
    if (error) throw error;
    return data || { ...DEFAULT_AGENT_SETTINGS };
  }

  async saveSettings(patch) {
    const row = { ...DEFAULT_AGENT_SETTINGS, ...patch, id: 'default', updated_at: now() };
    const { data, error } = await this.supabase.from('agent_settings').upsert(row, { onConflict: 'id' }).select('*').single();
    if (error) throw error;
    return data;
  }

  async getAnalytics() {
    // fetch minimal data for analytics; for assessment scale this is fine
    const [{ data: calls, error: cErr }, { data: handoffs, error: hErr }] = await Promise.all([
      this.supabase.from('calls').select('*').order('started_at', { ascending: false }).limit(1000),
      this.supabase.from('handoffs').select('id,status').limit(1000),
    ]);
    if (cErr) throw cErr;
    if (hErr) throw hErr;
    const list = calls || [];
    const totalCalls = list.length;
    const resolvedCalls = list.filter((c) => c.resolution_status === 'resolved').length;
    const pendingHandoffs = (handoffs || []).filter((h) => h.status === 'pending').length;
    const resolutionRate = totalCalls ? Math.round((resolvedCalls / totalCalls) * 100) : 0;
    const intentCounts = {};
    for (const c of list) { const k = (c.customer_intent || 'unknown').trim() || 'unknown'; intentCounts[k] = (intentCounts[k] || 0) + 1; }
    const topIntents = Object.entries(intentCounts).map(([intent, count]) => ({ intent, count })).sort((a,b)=>b.count-a.count).slice(0,6);
    const langCounts = {};
    for (const c of list) { const k = (c.language || 'unknown').trim() || 'unknown'; langCounts[k] = (langCounts[k] || 0) + 1; }
    const languageDistribution = Object.entries(langCounts).map(([language, count]) => ({ language, count }));
    const byDay = {};
    for (const c of list) { const d = (c.started_at || c.created_at || '').slice(0,10); if (d) byDay[d] = (byDay[d] || 0) + 1; }
    const volume = Object.entries(byDay).map(([date, count]) => ({ date, count })).sort((a,b)=>a.date.localeCompare(b.date)).slice(-14);
    return { totalCalls, resolvedCalls, resolutionRate, pendingHandoffs, topIntents, languageDistribution, volume, recentCalls: list.slice(0,8) };
  }
}
