import { useCallback, useEffect, useState } from 'react';
import { Search, History, FileText, X, Clock, Wrench, Languages, Smile } from 'lucide-react';
import { api } from '../services/api.js';
import { StatusBadge, EmptyState, LoadingState, SectionHeader, RefreshButton } from '../components/UI.jsx';

export default function CallHistory() {
  const [calls, setCalls] = useState([]);
  const [filters, setFilters] = useState({ q: '', status: '', language: '' });
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { calls: rows } = await api.calls(filters);
      setCalls(rows);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const open = async (id) => {
    try {
      const { call } = await api.call(id);
      setDetail(call);
    } catch (err) { setError(err.message); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Call History</h2>
          <p className="text-xs text-slate-400">Persisted conversations, full transcripts, tool usage and call summaries.</p>
        </div>
        <RefreshButton onClick={load} loading={loading} />
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">{error}</div>}

      <div className="card p-5">
        <SectionHeader title="Call Records" subtitle={`${calls.length} call${calls.length === 1 ? '' : 's'}`} />
        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input className="input pl-10" placeholder="Search ID, intent, order…" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
          </div>
          <select className="input" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">All resolution statuses</option>
            {['resolved', 'open', 'handoff', 'incomplete', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="input" value={filters.language} onChange={(e) => setFilters((f) => ({ ...f, language: e.target.value }))}>
            <option value="">All languages</option>
            {['English', 'Hindi', 'Hinglish', 'Auto'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {loading ? <LoadingState /> : calls.length === 0 ? (
          <EmptyState icon={History} title="No call records" description="Live voice calls are saved here automatically, along with full transcripts and summaries." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.07] text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 pr-3">Call</th>
                  <th className="py-2.5 pr-3">Intent</th>
                  <th className="py-2.5 pr-3">Language</th>
                  <th className="py-2.5 pr-3">Verified</th>
                  <th className="py-2.5 pr-3">Tools</th>
                  <th className="py-2.5 pr-3">Resolution</th>
                  <th className="py-2.5">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {calls.map((c) => (
                  <tr key={c.id} className="cursor-pointer hover:bg-white/[0.03]" onClick={() => open(c.id)}>
                    <td className="py-3 pr-3 font-mono text-violet-300">{c.groq_call_id || c.id?.slice(0, 8)}</td>
                    <td className="py-3 pr-3 text-slate-200">{String(c.customer_intent || '—').replaceAll('_', ' ')}</td>
                    <td className="py-3 pr-3 text-slate-400">{c.language || '—'}</td>
                    <td className="py-3 pr-3"><StatusBadge status={c.verification_status} /></td>
                    <td className="py-3 pr-3 text-slate-400">{(c.tools_used || []).join(', ') || '—'}</td>
                    <td className="py-3 pr-3"><StatusBadge status={c.resolution_status} /></td>
                    <td className="py-3 text-slate-500">{c.started_at ? new Date(c.started_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setDetail(null)}>
          <div className="card max-h-[88vh] w-full max-w-2xl overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-violet-300">Call Record</p>
                <h3 className="mt-1 font-mono text-lg font-bold text-white">{detail.groq_call_id || detail.id}</h3>
              </div>
              <button className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10" onClick={() => setDetail(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Intent</p><p className="mt-1 font-semibold text-white">{String(detail.customer_intent || '—').replaceAll('_', ' ')}</p></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Language</p><p className="mt-1 font-semibold text-white">{detail.language || '—'}</p></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Sentiment</p><p className="mt-1 font-semibold text-white">{detail.customer_sentiment || '—'}</p></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Verification</p><div className="mt-1"><StatusBadge status={detail.verification_status} /></div></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Resolution</p><div className="mt-1"><StatusBadge status={detail.resolution_status} /></div></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Order</p><p className="mt-1 font-mono font-semibold text-violet-300">{detail.order_id || '—'}</p></div>
            </div>

            <div className="mt-3 rounded-xl bg-white/[0.03] p-3 text-xs">
              <p className="flex items-center gap-1.5 text-slate-500"><Wrench className="h-3.5 w-3.5" /> Tools used</p>
              <p className="mt-1 font-medium text-slate-200">{(detail.tools_used || []).join(', ') || 'None'}</p>
            </div>
            <div className="mt-3 rounded-xl bg-white/[0.03] p-3 text-xs">
              <p className="flex items-center gap-1.5 text-slate-500"><FileText className="h-3.5 w-3.5" /> Summary</p>
              <p className="mt-1 leading-relaxed text-slate-200">{detail.summary || 'No summary available.'}</p>
            </div>
            {detail.voice_settings && (
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-400">
                <span className="badge bg-white/5">{detail.voice_settings.voice}</span>
                <span className="badge bg-white/5">{detail.voice_settings.tone}</span>
                <span className="badge bg-white/5">{detail.voice_settings.speaking_speed}x</span>
                <span className="badge bg-white/5">{detail.voice_settings.reply_length}</span>
              </div>
            )}

            <div className="mt-5">
              <h4 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300"><Clock className="h-3.5 w-3.5 text-violet-300" /> Full Transcript</h4>
              <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-white/[0.06] bg-navy-950/60 p-3">
                {(detail.transcripts || []).length === 0 ? <p className="py-6 text-center text-xs text-slate-500">No transcript lines saved.</p> : detail.transcripts.map((t) => (
                  <div key={t.id} className={`text-xs ${t.role === 'user' ? 'text-blue-200' : t.role === 'assistant' ? 'text-violet-200' : 'text-slate-500'}`}>
                    <span className="mr-2 font-bold uppercase">{t.role}</span>
                    <span>{t.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
