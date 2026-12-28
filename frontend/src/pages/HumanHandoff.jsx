import { useCallback, useEffect, useState } from 'react';
import { Headphones, Clock, CheckCircle2, FileText, ShieldCheck, Filter } from 'lucide-react';
import { api } from '../services/api.js';
import { StatusBadge, EmptyState, LoadingState, SectionHeader, RefreshButton } from '../components/UI.jsx';

export default function HumanHandoff() {
  const [handoffs, setHandoffs] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { handoffs: rows } = await api.handoffs(status);
      setHandoffs(rows);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const changeStatus = async (id, next) => {
    try { await api.updateHandoffStatus(id, next); await load(); }
    catch (err) { setError(err.message); }
  };

  const pending = handoffs.filter((h) => h.status === 'pending').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Human Handoff</h2>
          <p className="text-xs text-slate-400">Simulated support queue — Aria creates a ticket via transfer_to_human.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
            <Filter className="h-3.5 w-3.5 text-violet-300" />
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="bg-transparent outline-none">
              <option value="" className="bg-navy-900">All statuses</option>
              <option value="pending" className="bg-navy-900">Pending</option>
              <option value="in_progress" className="bg-navy-900">In progress</option>
              <option value="completed" className="bg-navy-900">Completed</option>
            </select>
          </div>
          <RefreshButton onClick={load} loading={loading} />
        </div>
      </div>

      <div className="rounded-xl border border-blue-500/25 bg-blue-500/10 px-4 py-3 text-xs text-blue-100">
        {pending} pending request{pending === 1 ? '' : 's'} · Handoffs are recorded as support tickets, not live telephone transfers.
      </div>
      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">{error}</div>}

      {loading ? <LoadingState /> : handoffs.length === 0 ? (
        <EmptyState icon={Headphones} title="No handoff requests" description="When a customer asks for human support or Aria escalates a complex request, the ticket appears here and on the dashboard." />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {handoffs.map((h) => (
            <div key={h.id} className="card card-hover p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-violet-300">Support Request</p>
                  <h3 className="mt-1 text-sm font-bold text-white">{h.customer_name || 'Unnamed customer'}</h3>
                </div>
                <StatusBadge status={h.status} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="text-slate-500">Order</p>
                  <p className="mt-1 font-mono font-semibold text-violet-300">{h.order_id || 'Not provided'}</p>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="text-slate-500 flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Identity</p>
                  <p className={`mt-1 font-semibold ${h.verified ? 'text-emerald-300' : 'text-amber-300'}`}>{h.verified ? 'Verified' : 'Not verified'}</p>
                </div>
              </div>

              <div className="mt-3 rounded-xl bg-white/[0.03] p-3 text-xs">
                <p className="flex items-center gap-1.5 text-slate-500"><Clock className="h-3.5 w-3.5" /> Transfer reason</p>
                <p className="mt-1 text-slate-200">{h.reason}</p>
              </div>
              <div className="mt-3 rounded-xl bg-white/[0.03] p-3 text-xs">
                <p className="flex items-center gap-1.5 text-slate-500"><FileText className="h-3.5 w-3.5" /> Conversation summary</p>
                <p className="mt-1 leading-relaxed text-slate-300">{h.summary || 'No summary provided.'}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                <span className="text-[11px] text-slate-500">{new Date(h.created_at).toLocaleString()}</span>
                <div className="flex gap-2">
                  {h.status === 'pending' && <button className="btn-ghost py-1.5 text-[11px]" onClick={() => changeStatus(h.id, 'in_progress')}>Start working</button>}
                  {h.status !== 'completed' && <button className="btn-primary py-1.5 text-[11px]" onClick={() => changeStatus(h.id, 'completed')}><CheckCircle2 className="h-3.5 w-3.5" /> Mark completed</button>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
