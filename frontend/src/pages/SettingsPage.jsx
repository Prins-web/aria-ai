import { useCallback, useEffect, useState } from 'react';
import {
  Database, CheckCircle2, XCircle, Server, Code2,
  ShieldCheck, BookOpen, RefreshCw, ExternalLink,
} from 'lucide-react';
import { api } from '../services/api.js';
import { SectionHeader } from '../components/UI.jsx';
import { POLICIES } from '../services/policies.js';

function StatusRow({ label, ok, detail }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
      <div>
        <p className="text-xs font-semibold text-white">{label}</p>
        <p className="mt-0.5 text-[11px] text-slate-500">{detail}</p>
      </div>
      <span className={`badge shrink-0 ${ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
        {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
        {ok ? 'Configured' : 'Not configured'}
      </span>
    </div>
  );
}

export default function SettingsPage() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const data = await api.status(); setStatus(data); }
    catch (err) { setError(err.message); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const cfg = status?.config || {};
  const db = status?.database || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Settings & System Status</h2>
          <p className="text-xs text-slate-400">Live configuration checks and environment setup guidance.</p>
        </div>
        <button className="btn-ghost" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Check status</button>
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">{error} — backend is unreachable.</div>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="card p-5">
          <SectionHeader title="API Configuration" subtitle="Groq and Supabase keys stay on the Express backend; nothing secret is shipped to the browser" />
          <div className="space-y-2.5">
            <StatusRow label="Groq API key (STT · LLM · TTS)" ok={cfg.groqConfigured} detail="GROQ_API_KEY in backend/.env" />
            <StatusRow label="Groq chat model" ok={Boolean(cfg.groqModel)} detail={cfg.groqModel || 'llama-3.3-70b-versatile'} />
            <StatusRow label="Groq speech-to-text model" ok={Boolean(cfg.groqSttModel)} detail={cfg.groqSttModel || 'whisper-large-v3-turbo'} />
            <StatusRow label="Supabase server credentials" ok={cfg.supabaseConfigured} detail="SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY on backend only" />
            <StatusRow label="Database connection" ok={db.ok !== false} detail={db.message || 'Checking…'} />
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-navy-950/60 p-3 text-xs text-slate-400">
            <Server className="h-4 w-4 text-violet-300" />
            Backend mode: <span className="font-semibold text-white">{db.mode === 'supabase' ? 'Supabase PostgreSQL' : 'In-memory demo store'}</span>
          </div>
        </div>

        <div className="card p-5">
          <SectionHeader title="Environment Configuration" subtitle="Copy .env.example files and fill in real keys" />
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-white/[0.06] bg-navy-950/60 p-3.5">
              <p className="flex items-center gap-2 font-semibold text-blue-200"><Database className="h-4 w-4" /> backend/.env (all secrets live here)</p>
              <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-300">{`PORT=4000
CORS_ORIGIN=https://your-app.vercel.app
GROQ_API_KEY=gsk_...
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_STT_MODEL=whisper-large-v3-turbo
GROQ_TTS_MODEL=canopylabs/orpheus-v1-english
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
DEMO_MODE=auto`}</pre>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-navy-950/60 p-3.5">
              <p className="flex items-center gap-2 font-semibold text-violet-200"><Code2 className="h-4 w-4" /> frontend/.env (no secrets)</p>
              <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-300">{`VITE_API_BASE_URL=/api`}</pre>
            </div>
            <p className="leading-relaxed text-slate-500">
              Apply <code className="text-slate-300">supabase/migrations/001_initial_schema.sql</code> and
              <code className="ml-1 text-slate-300">002_seed_and_reset.sql</code> in the Supabase SQL editor. RLS blocks all anon access;
              only the backend service-role key reads customer data.
            </p>
          </div>
        </div>

        <div className="card p-5 xl:col-span-2">
          <SectionHeader title="Enforced Business Policies" subtitle="Implemented in backend/src/services/policies.js & orderService.js" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Shipping', POLICIES.shipping.message],
              ['Returns', POLICIES.returns.message],
              ['Damaged Products', POLICIES.damaged.message],
              ['Cancellation', POLICIES.cancellation.message],
              ['Cash on Delivery', POLICIES.cod.message],
              ['Discounts', POLICIES.discounts.message],
              ['Medical Advice', POLICIES.medical.message],
            ].map(([title, text]) => (
              <div key={title} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-white"><ShieldCheck className="h-3.5 w-3.5 text-violet-300" /> {title}</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-violet-300">
            <a className="inline-flex items-center gap-1 hover:underline" href="https://console.groq.com/docs/speech-to-text" target="_blank" rel="noreferrer">Groq Speech-to-Text <ExternalLink className="h-3 w-3" /></a>
            <a className="inline-flex items-center gap-1 hover:underline" href="https://console.groq.com/docs/text-to-speech" target="_blank" rel="noreferrer">Groq Text-to-Speech <ExternalLink className="h-3 w-3" /></a>
            <a className="inline-flex items-center gap-1 hover:underline" href="https://console.groq.com/docs/tool-use/overview" target="_blank" rel="noreferrer">Groq Tool Use <ExternalLink className="h-3 w-3" /></a>
            <span className="inline-flex items-center gap-1 text-slate-500"><BookOpen className="h-3.5 w-3.5" /> See README.md & DECISIONS.md</span>
          </div>
        </div>
      </div>
    </div>
  );
}
