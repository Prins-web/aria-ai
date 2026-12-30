import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2, XCircle, Server, Code2, ShieldCheck,
  BookOpen, RefreshCw, ExternalLink, Cpu, Ear, Volume2,
} from 'lucide-react';
import { api } from '../services/api.js';
import { SectionHeader } from '../components/UI.jsx';
import GroqKeySetup from '../components/GroqKeySetup.jsx';
import { POLICIES } from '../services/policies.js';

function ModelRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/10 text-violet-300">
          <Icon className="h-4 w-4" />
        </div>
        <p className="text-xs font-semibold text-white">{label}</p>
      </div>
      <code className="truncate rounded-lg bg-navy-950/80 px-2.5 py-1 font-mono text-[11px] text-violet-200">{value || '—'}</code>
    </div>
  );
}

export default function SettingsPage({ config, onConfigChange }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.status();
      setStatus(data);
      onConfigChange?.(data.config);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [onConfigChange]);

  useEffect(() => { load(); }, [load]);

  const cfg = config || status?.config || {};
  const db = status?.database || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Settings & System Status</h2>
          <p className="text-xs text-slate-400">Groq-only configuration — paste your key below and start talking immediately.</p>
        </div>
        <button className="btn-ghost" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Check status
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error} — backend is unreachable.
        </div>
      )}

      <GroqKeySetup config={cfg} onSaved={onConfigChange} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="card p-5">
          <SectionHeader title="Groq Pipeline Status" subtitle="Every stage runs on the Express backend using your single Groq key" />
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <div>
                <p className="text-xs font-semibold text-white">Groq API connection</p>
                <p className="mt-0.5 text-[11px] text-slate-500">https://api.groq.com/openai/v1</p>
              </div>
              <span className={`badge shrink-0 ${cfg.groqConfigured ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                {cfg.groqConfigured ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                {cfg.groqConfigured ? 'Configured' : 'Not configured'}
              </span>
            </div>
            <ModelRow icon={Ear} label="Speech-to-text (Whisper)" value={cfg.groqSttModel} />
            <ModelRow icon={Cpu} label="Chat + tool calling" value={cfg.groqModel} />
            <ModelRow icon={Volume2} label="Text-to-speech (Orpheus)" value={cfg.groqTtsModel} />
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-navy-950/60 p-3 text-xs text-slate-400">
              <Server className="h-4 w-4 text-violet-300" />
              Data store: <span className="font-semibold text-white">{db.mode === 'memory' ? 'In-memory store (6 seeded orders)' : 'Ready'}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Groq Orpheus TTS requires one-time terms acceptance in your Groq account. Until accepted, Aria automatically speaks with a female browser voice.{' '}
              <a className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:underline" href="https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english" target="_blank" rel="noreferrer">
                Accept Orpheus terms <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          </div>
        </div>

        <div className="card p-5">
          <SectionHeader title="Environment Configuration" subtitle="GROQ_API_KEY is the only key your deployment needs" />
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-white/[0.06] bg-navy-950/60 p-3.5">
              <p className="flex items-center gap-2 font-semibold text-blue-200"><Server className="h-4 w-4" /> backend/.env (server-side secret)</p>
              <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-300">{`PORT=4000
CORS_ORIGIN=https://your-app.vercel.app
# 👉 GROQ API KEY HERE
GROQ_API_KEY=GROQ_API_KEY_HERE
GROQ_MODEL=openai/gpt-oss-120b
GROQ_STT_MODEL=whisper-large-v3-turbo
GROQ_TTS_MODEL=canopylabs/orpheus-v1-english`}</pre>
              <p className="mt-2 text-[11px] text-slate-500">
                Tip: pasting the key in the card above writes it here automatically and applies it without a restart.
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-navy-950/60 p-3.5">
              <p className="flex items-center gap-2 font-semibold text-violet-200"><Code2 className="h-4 w-4" /> frontend/.env (no secrets)</p>
              <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-300">{`VITE_API_BASE_URL=/api`}</pre>
            </div>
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
