import { useCallback, useEffect, useState } from 'react';
import { PhoneCall, CheckCircle2, Percent, UserRoundPlus, Clock, Sparkles } from 'lucide-react';
import { api } from '../services/api.js';
import { StatCard, StatusBadge, EmptyState, LoadingState, SectionHeader, RefreshButton } from '../components/UI.jsx';
import { BarChart, HorizontalBars, DonutChart } from '../components/Charts.jsx';

export default function Dashboard({ onNavigate }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { analytics: data } = await api.analytics();
      setAnalytics(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label="Loading manager analytics from database…" />;
  if (error) {
    return (
      <div className="card p-6">
        <p className="text-sm font-semibold text-rose-300">Could not load analytics</p>
        <p className="mt-1 text-xs text-slate-400">{error}</p>
        <button className="btn-ghost mt-4" onClick={load}>Try again</button>
      </div>
    );
  }

  const a = analytics || {};
  const volume = (a.volume || []).map((d) => ({ label: d.date?.slice(5) || d.date, count: d.count }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Manager Analytics</h2>
          <p className="text-xs text-slate-400">Live metrics calculated directly from persisted call & handoff records.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary" onClick={() => onNavigate('live')}><Sparkles className="h-4 w-4" /> Start a live call</button>
          <RefreshButton onClick={load} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Calls" value={a.totalCalls ?? 0} sublabel="All recorded conversations" icon={PhoneCall} accent="violet" />
        <StatCard label="Successful Resolutions" value={a.resolvedCalls ?? 0} sublabel="Resolved without handoff" icon={CheckCircle2} accent="emerald" />
        <StatCard label="Resolution Rate" value={`${a.resolutionRate ?? 0}%`} sublabel="Of all recorded calls" icon={Percent} accent="blue" />
        <StatCard label="Pending Human Handoffs" value={a.pendingHandoffs ?? 0} sublabel="Awaiting support agent" icon={UserRoundPlus} accent="amber" />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <SectionHeader title="Call Volume" subtitle="Calls per day (from actual call timestamps)" />
          <BarChart data={volume} labelKey="label" valueKey="count" />
        </div>
        <div className="card p-5">
          <SectionHeader title="Language Distribution" subtitle="English · Hindi · Hinglish" />
          <DonutChart data={a.languageDistribution || []} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="card p-5">
          <SectionHeader title="Most Common Customer Intents" subtitle="Inferred from call transcripts" />
          <HorizontalBars data={a.topIntents || []} />
        </div>
        <div className="card p-5 xl:col-span-2">
          <SectionHeader
            title="Recent Conversations"
            subtitle="Latest calls in the database"
            action={<button className="text-xs font-semibold text-violet-300 hover:text-violet-200" onClick={() => onNavigate('history')}>View all →</button>}
          />
          {(a.recentCalls || []).length === 0 ? (
            <EmptyState icon={Clock} title="No conversations yet" description="Start a live voice call to generate real call records, transcripts and analytics." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.07] text-[10px] uppercase tracking-wider text-slate-500">
                  <tr><th className="py-2.5 pr-3">Call ID</th><th className="py-2.5 pr-3">Intent</th><th className="py-2.5 pr-3">Language</th><th className="py-2.5 pr-3">Status</th><th className="py-2.5">Started</th></tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {a.recentCalls.map((c) => (
                    <tr key={c.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 font-mono text-slate-300">{c.groq_call_id || c.id?.slice(0, 8)}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{String(c.customer_intent || '—').replaceAll('_', ' ')}</td>
                      <td className="py-2.5 pr-3 text-slate-400">{c.language || '—'}</td>
                      <td className="py-2.5 pr-3"><StatusBadge status={c.resolution_status} /></td>
                      <td className="py-2.5 text-slate-500">{c.started_at ? new Date(c.started_at).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
