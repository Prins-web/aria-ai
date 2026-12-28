export function BarChart({ data = [], labelKey = 'label', valueKey = 'count', color = 'violet' }) {
  const max = Math.max(1, ...data.map((d) => Number(d[valueKey]) || 0));
  const gradient = color === 'blue'
    ? 'from-blue-500 to-cyan-400'
    : color === 'emerald'
      ? 'from-emerald-500 to-teal-400'
      : 'from-violet-500 to-blue-500';
  if (!data.length) return <p className="py-8 text-center text-xs text-slate-500">No data yet. Calls will appear here.</p>;
  return (
    <div className="flex h-44 items-end gap-3 px-2">
      {data.map((d, i) => {
        const value = Number(d[valueKey]) || 0;
        const pct = Math.max(6, Math.round((value / max) * 100));
        return (
          <div key={`${d[labelKey]}-${i}`} className="group flex flex-1 flex-col items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-300">{value}</span>
            <div className="flex w-full flex-1 items-end">
              <div
                className={`w-full rounded-t-lg bg-gradient-to-t ${gradient} opacity-85 transition-all duration-500 group-hover:opacity-100`}
                style={{ height: `${pct}%` }}
                title={`${d[labelKey]}: ${value}`}
              />
            </div>
            <span className="max-w-full truncate text-[10px] text-slate-500" title={d[labelKey]}>{d[labelKey]}</span>
          </div>
        );
      })}
    </div>
  );
}

export function HorizontalBars({ data = [], labelKey = 'intent', valueKey = 'count' }) {
  const max = Math.max(1, ...data.map((d) => Number(d[valueKey]) || 0));
  if (!data.length) return <p className="py-8 text-center text-xs text-slate-500">No intents recorded yet.</p>;
  return (
    <div className="space-y-3.5">
      {data.map((d) => (
        <div key={d[labelKey]}>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">{String(d[labelKey]).replaceAll('_', ' ')}</span>
            <span className="text-slate-500">{d[valueKey]}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500 transition-all duration-500"
              style={{ width: `${Math.round(((Number(d[valueKey]) || 0) / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DonutChart({ data = [] }) {
  const total = data.reduce((sum, d) => sum + (Number(d.count) || 0), 0);
  const colors = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EC4899'];
  if (!total) return <p className="py-8 text-center text-xs text-slate-500">No language data yet.</p>;
  let acc = 0;
  const segments = data.map((d, i) => {
    const pct = ((Number(d.count) || 0) / total) * 100;
    const seg = { ...d, pct, color: colors[i % colors.length], offset: acc };
    acc += pct;
    return seg;
  });
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90">
          {segments.map((s) => (
            <circle
              key={s.language}
              cx="65" cy="65" r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="16"
              strokeDasharray={`${(s.pct / 100) * c} ${c}`}
              strokeDashoffset={-(s.offset / 100) * c}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold text-white">{total}</span>
          <span className="text-[10px] uppercase tracking-wider text-slate-500">calls</span>
        </div>
      </div>
      <div className="space-y-2">
        {segments.map((s) => (
          <div key={s.language} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="flex-1 text-slate-300">{s.language}</span>
            <span className="font-semibold text-slate-400">{Math.round(s.pct)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
