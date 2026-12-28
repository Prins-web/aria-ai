import { ArrowUpRight, RefreshCw } from 'lucide-react';

export function StatCard({ label, value, sublabel, icon: Icon, accent = 'violet', trend }) {
  const accents = {
    violet: 'from-violet-600/20 to-violet-500/5 text-violet-300 ring-violet-500/25',
    blue: 'from-blue-600/20 to-blue-500/5 text-blue-300 ring-blue-500/25',
    emerald: 'from-emerald-600/20 to-emerald-500/5 text-emerald-300 ring-emerald-500/25',
    amber: 'from-amber-600/20 to-amber-500/5 text-amber-300 ring-amber-500/25',
  };
  return (
    <div className="card card-hover p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2.5 text-3xl font-extrabold tracking-tight text-white">{value}</p>
          {sublabel && <p className="mt-1 text-xs text-slate-500">{sublabel}</p>}
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ring-1 ${accents[accent] || accents.violet}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {trend && (
        <p className="mt-3 inline-flex items-center gap-1 text-xs text-emerald-400">
          <ArrowUpRight className="h-3.5 w-3.5" /> {trend}
        </p>
      )}
    </div>
  );
}

export function StatusBadge({ status }) {
  const s = String(status || 'unknown').toLowerCase();
  const styles = {
    resolved: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25',
    delivered: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25',
    completed: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25',
    processing: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
    pending: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
    shipped: 'bg-blue-500/15 text-blue-300 ring-blue-500/25',
    'out for delivery': 'bg-blue-500/15 text-blue-300 ring-blue-500/25',
    'in_progress': 'bg-blue-500/15 text-blue-300 ring-blue-500/25',
    cancelled: 'bg-rose-500/15 text-rose-300 ring-rose-500/25',
    incomplete: 'bg-rose-500/15 text-rose-300 ring-rose-500/25',
    handoff: 'bg-violet-500/15 text-violet-300 ring-violet-500/25',
    open: 'bg-slate-500/15 text-slate-300 ring-slate-500/25',
    verified: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25',
    unverified: 'bg-slate-500/15 text-slate-400 ring-slate-500/25',
    prepaid: 'bg-violet-500/15 text-violet-300 ring-violet-500/25',
    cod: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
    none: 'bg-slate-500/15 text-slate-500 ring-slate-500/20',
  };
  return <span className={`badge ring-1 ${styles[s] || styles.open}`}>{status || 'Unknown'}</span>;
}

export function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-14 text-center">
      {Icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300"><Icon className="h-6 w-6" /></div>}
      <p className="text-sm font-semibold text-slate-200">{title}</p>
      <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>
    </div>
  );
}

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="space-y-4">
      <div className="skeleton h-24 rounded-2xl" />
      <div className="skeleton h-64 rounded-2xl" />
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

export function SectionHeader({ title, subtitle, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function RefreshButton({ onClick, loading }) {
  return (
    <button onClick={onClick} className="btn-ghost py-1.5 text-xs" disabled={loading}>
      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
    </button>
  );
}
