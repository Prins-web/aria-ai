import { useState } from 'react';
import {
  KeyRound, Eye, EyeOff, Save, Trash2, CheckCircle2,
  AlertTriangle, ExternalLink, Loader2, ShieldCheck,
} from 'lucide-react';
import { api } from '../services/api.js';

export default function GroqKeySetup({ compact = false, config = {}, onSaved }) {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const configured = Boolean(config.groqConfigured);

  const handleSave = async (e) => {
    e.preventDefault();
    const value = apiKey.trim();
    if (!value) {
      setFeedback({ type: 'error', text: 'Paste your Groq API key (gsk_...) first.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.saveGroqKey(value);
      setApiKey('');
      onSaved?.(res.config);
      setFeedback({
        type: res.warning ? 'warning' : 'success',
        text: res.warning
          ? `${res.message} ${res.warning}`
          : `${res.message} Verified with Groq · active key ${res.keyHint}. Voice calls are live now.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.clearGroqKey();
      onSaved?.(res.config);
      setFeedback({ type: 'success', text: 'Groq API key removed from backend/.env.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 ${
      configured
        ? 'border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] via-navy-850/80 to-navy-900/90'
        : 'border-violet-500/30 bg-gradient-to-br from-violet-600/15 via-navy-850/90 to-navy-900/95 shadow-glow'
    }`}>
      <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-violet-500/15 blur-3xl" />

      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${
            configured
              ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
              : 'bg-violet-500/20 text-violet-200 ring-violet-400/30'
          }`}>
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-violet-300">Groq API Key</p>
            <h3 className="mt-0.5 text-base font-bold text-white">GROQ API KEY HERE</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              {compact
                ? 'One key powers Whisper STT, Llama tool-calling and Orpheus TTS.'
                : 'One server-side key powers the entire voice pipeline: Whisper STT, Groq LLM tool-calling and Orpheus TTS.'}
            </p>
          </div>
        </div>
        {configured ? (
          <span className="badge bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30">
            <CheckCircle2 className="h-3.5 w-3.5" /> Connected · {config.groqKeyHint || 'key set'}
          </span>
        ) : (
          <span className="badge bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30">
            <AlertTriangle className="h-3.5 w-3.5" /> Key required
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="relative mt-5 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <input
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => { setApiKey(e.target.value); if (feedback?.type === 'error') setFeedback(null); }}
            placeholder="GROQ API KEY HERE — paste gsk_..."
            autoComplete="off"
            spellCheck={false}
            aria-label="Groq API key"
            className="input pr-11 font-mono text-xs tracking-wide"
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label={showKey ? 'Hide API key' : 'Show API key'}
          >
            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <button type="submit" className="btn-primary shrink-0" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Verifying…' : configured ? 'Replace key' : 'Save & verify key'}
        </button>
        {configured && (
          <button type="button" onClick={handleClear} disabled={saving} className="btn-ghost shrink-0 px-3 text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/10" title="Remove saved Groq key">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </form>

      <div className="relative mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Stored server-side in <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-slate-200">backend/.env</code> — never bundled into the frontend
        </span>
        <a
          href="https://console.groq.com/keys"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:text-violet-200 hover:underline"
        >
          Get a Groq key <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {feedback && (
        <div role="status" className={`relative mt-3 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
          feedback.type === 'error'
            ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            : feedback.type === 'warning'
              ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
        }`}>
          {feedback.text}
        </div>
      )}
    </div>
  );
}
