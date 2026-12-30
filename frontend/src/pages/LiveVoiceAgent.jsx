import { useEffect, useRef } from 'react';
import {
  Mic, MicOff, PhoneOff, Radio, Activity, AlertTriangle,
  Ear, Brain, Volume2, Zap, ShieldCheck, Languages, Settings2,
  Sparkles, ArrowRight,
} from 'lucide-react';
import Waveform from '../components/Waveform.jsx';
import GroqKeySetup from '../components/GroqKeySetup.jsx';
import { useVoiceAgent } from '../hooks/useVoiceAgent.js';

const STATUS_META = {
  idle: { label: 'Ready', icon: Radio, color: 'text-slate-400', ring: 'ring-slate-500/30' },
  listening: { label: 'Listening', icon: Ear, color: 'text-blue-300', ring: 'ring-blue-500/40' },
  thinking: { label: 'Thinking', icon: Brain, color: 'text-violet-300', ring: 'ring-violet-500/40' },
  speaking: { label: 'Speaking', icon: Volume2, color: 'text-emerald-300', ring: 'ring-emerald-500/40' },
};

const PIPELINE = [
  { key: 'listening', label: 'Whisper STT', detail: 'Speech → text', icon: Ear },
  { key: 'thinking', label: 'Groq LLM + Tools', detail: 'Policy-checked reply', icon: Brain },
  { key: 'speaking', label: 'Aria Female Voice', detail: 'Reply → voice', icon: Volume2 },
];

export default function LiveVoiceAgent({ settings, config, onConfigChange, onNavigate }) {
  const call = useVoiceAgent(settings);
  const transcriptEndRef = useRef(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [call.transcripts]);

  const meta = STATUS_META[call.status] || STATUS_META.idle;
  const StatusIcon = meta.icon;
  const keyReady = config ? config.groqConfigured : call.configured;

  return (
    <div className="space-y-6">
      {!call.checkingConfig && !keyReady && (
        <GroqKeySetup compact config={config || { groqConfigured: call.configured }} onSaved={onConfigChange} />
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        {/* Main voice stage */}
        <div className="card relative overflow-hidden p-6 xl:col-span-3">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-violet-600/15 blur-3xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-violet-300">
                <Sparkles className="h-3.5 w-3.5" /> Live Voice Agent
              </p>
              <h2 className="mt-1 text-2xl font-bold text-white">Talk to Aria</h2>
              <p className="mt-1 text-xs text-slate-400">English · Hindi · Hinglish — powered by your Groq API key</p>
            </div>
            <span className={`badge ring-1 ${call.connected ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30' : 'bg-white/5 text-slate-400 ring-white/10'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${call.connected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
              {call.connected ? 'Connected' : 'Offline'}
            </span>
          </div>

          {/* Groq pipeline visualization */}
          <div className="relative mt-6 grid grid-cols-3 gap-2">
            {PIPELINE.map(({ key, label, detail, icon: Icon }, idx) => {
              const active = call.connected && call.status === key;
              return (
                <div key={key} className={`relative rounded-xl border px-3 py-2.5 transition-all duration-300 ${
                  active
                    ? 'border-violet-400/50 bg-violet-500/15 shadow-glow'
                    : 'border-white/[0.06] bg-white/[0.02]'
                }`}>
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-violet-200' : 'text-slate-500'}`} />
                    <p className={`truncate text-[11px] font-semibold ${active ? 'text-white' : 'text-slate-300'}`}>{label}</p>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-slate-500">{detail}</p>
                  {idx < 2 && <ArrowRight className="absolute -right-2.5 top-1/2 hidden h-3.5 w-3.5 -translate-y-1/2 text-slate-600 sm:block" />}
                </div>
              );
            })}
          </div>

          <div className="relative my-8 flex flex-col items-center">
            <div className="relative">
              {call.connected && (
                <span className="absolute inset-0 rounded-full bg-violet-500/30 animate-pulseRing" />
              )}
              <button
                onClick={call.connected ? call.end : call.start}
                disabled={call.connecting}
                aria-label={call.connected ? 'End call' : 'Start call'}
                className={`relative flex h-28 w-28 items-center justify-center rounded-full transition-all duration-300 ${
                  call.connected
                    ? 'bg-gradient-to-br from-rose-500 to-rose-700 shadow-[0_0_50px_rgba(244,63,94,0.35)] hover:scale-105'
                    : 'bg-gradient-to-br from-violet-500 via-violet-600 to-blue-600 shadow-glow hover:scale-105'
                } disabled:opacity-60`}
              >
                {call.connected ? <PhoneOff className="h-11 w-11 text-white" /> : <Mic className="h-11 w-11 text-white" />}
              </button>
            </div>
            <div className={`mt-5 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ring-1 bg-navy-900/70 ${meta.color} ${meta.ring}`}>
              <StatusIcon className="h-4 w-4" />
              {call.connecting ? 'Connecting…' : call.connected ? meta.label : 'Ready to start'}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {call.connected ? 'Speak naturally. Aria will finish each full reply before listening again.' : 'Click the microphone to begin a real voice conversation'}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.06] bg-navy-950/60 px-3 py-2">
            <Waveform volume={call.volume} active={call.connected} status={call.status} />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500"><Zap className="h-3.5 w-3.5 text-violet-300" /> Response time</div>
              <p className="mt-1 text-lg font-bold text-white">{call.responseMs != null ? `${(call.responseMs / 1000).toFixed(2)}s` : '—'}</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500"><Activity className="h-3.5 w-3.5 text-blue-300" /> Interruptions</div>
              <p className="mt-1 text-lg font-bold text-white">{call.interruptions}</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500"><Mic className="h-3.5 w-3.5 text-emerald-300" /> Mic level</div>
              <p className="mt-1 text-lg font-bold text-white">{Math.round(call.localVolume * 100)}%</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500"><Ear className="h-3.5 w-3.5 text-amber-300" /> Silence</div>
              <p className={`mt-1 text-sm font-bold ${call.silenceDetected ? 'text-amber-300' : 'text-white'}`}>{call.silenceDetected ? 'Check-in sent' : 'None'}</p>
            </div>
          </div>

          {call.error && (
            <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{call.error}</span>
            </div>
          )}
        </div>

        {/* Live transcript */}
        <div className="card flex flex-col p-5 xl:col-span-2">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <div>
              <h3 className="text-sm font-bold text-white">Live Transcript</h3>
              <p className="text-[11px] text-slate-500">Final utterances in real time</p>
            </div>
            <span className="badge bg-violet-500/15 text-violet-300">{call.transcripts.length} turns</span>
          </div>

          <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1" style={{ maxHeight: 460 }}>
            {call.transcripts.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-slate-500">
                <MicOff className="mb-3 h-8 w-8 text-slate-600" />
                <p>Conversation will appear here once the call starts.</p>
                <p className="mt-1 text-[11px]">Try: “I want to check my order ORD-101, last four digits 4321.”</p>
              </div>
            ) : (
              call.transcripts.map((t, i) => (
                <div key={`${t.timestamp}-${i}`} className={`flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    t.role === 'user'
                      ? 'rounded-br-sm bg-gradient-to-br from-violet-600 to-blue-600 text-white'
                      : 'rounded-bl-sm border border-white/[0.08] bg-navy-800 text-slate-100'
                  }`}>
                    <p className={`mb-1 text-[10px] font-bold uppercase tracking-wider ${t.role === 'user' ? 'text-violet-200' : 'text-violet-300'}`}>
                      {t.role === 'user' ? 'Customer' : 'Aria'}
                    </p>
                    {t.text}
                  </div>
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </div>

          <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-3 text-[11px] text-slate-400">
            <div className="flex items-center gap-2"><Languages className="h-3.5 w-3.5 text-violet-300" /> Language: {settings?.language || 'Auto'} (auto-detect STT)</div>
            <div className="flex items-center gap-2"><Settings2 className="h-3.5 w-3.5 text-blue-300" /> Voice: {settings?.voice || 'Hannah'} · {settings?.tone || 'Friendly'} · {settings?.speaking_speed || 1.0}x</div>
            <div className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> Order details require phone verification</div>
            <button className="font-semibold text-violet-300 hover:text-violet-200" onClick={() => onNavigate('control')}>Adjust agent settings →</button>
          </div>
        </div>
      </div>
    </div>
  );
}
