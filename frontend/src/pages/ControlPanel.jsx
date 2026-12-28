import { useEffect, useState } from 'react';
import {
  SlidersHorizontal, Play, Save, RotateCcw, Info, Gauge,
  Smile, Briefcase, HeartHandshake, Globe, MessageSquareText, Sparkles,
} from 'lucide-react';
import { api } from '../services/api.js';
import { VOICES } from '../services/vapiConfig.js';
import { LoadingState } from '../components/UI.jsx';

const TONES = [
  { id: 'Friendly', label: 'Friendly', desc: 'Warm and conversational', icon: Smile },
  { id: 'Formal', label: 'Formal', desc: 'Polished and precise', icon: Briefcase },
  { id: 'Empathetic', label: 'Empathetic', desc: 'Patient and understanding', icon: HeartHandshake },
];

const LANGUAGES = ['Auto', 'English', 'Hindi', 'Hinglish'];

export default function ControlPanel({ settings, setSettings, callActive, onNavigate }) {
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [previewing, setPreviewing] = useState('');

  useEffect(() => { if (settings) setDraft(settings); }, [settings]);

  if (!draft) return <LoadingState label="Loading agent settings…" />;

  const update = (patch) => { setDraft((d) => ({ ...d, ...patch })); setMessage(''); setError(''); };

  const save = async () => {
    setSaving(true); setError(''); setMessage('');
    try {
      const { settings: saved } = await api.saveSettings({
        speaking_speed: Number(draft.speaking_speed),
        tone: draft.tone,
        voice: draft.voice,
        language: draft.language,
        reply_length: draft.reply_length,
        custom_instructions: draft.custom_instructions || '',
      });
      setSettings(saved);
      setDraft(saved);
      setMessage('Settings saved to database. They will be applied to the next voice call.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true); setError('');
    try {
      const { settings: fresh } = await api.resetSettings();
      setSettings(fresh);
      setDraft(fresh);
      setMessage('Default settings restored.');
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  };

  const preview = (voice) => {
    if (!('speechSynthesis' in window)) {
      setError('Browser speech preview is not supported in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(voice.sample);
    utter.lang = voice.id === 'Naina' || voice.id === 'Sagar' ? 'hi-IN' : 'en-US';
    utter.rate = Number(draft.speaking_speed) || 1;
    utter.onstart = () => setPreviewing(voice.id);
    utter.onend = () => setPreviewing('');
    utter.onerror = () => setPreviewing('');
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Agent Control Panel</h2>
          <p className="text-xs text-slate-400">Tune Aria's voice, pace, tone, language and behavior.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={reset} disabled={saving}><RotateCcw className="h-4 w-4" /> Reset defaults</button>
          <button className="btn-primary" onClick={save} disabled={saving}><Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save settings'}</button>
        </div>
      </div>

      {callActive && (
        <div className="flex items-start gap-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 p-3.5 text-xs text-blue-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
          A call is in progress. Vapi does not support changing voice, speed or model mid-call — saved settings take effect on the next call.
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Speed + tone */}
        <div className="card space-y-6 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white"><Gauge className="h-4 w-4 text-violet-300" /> Speaking Speed</div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs text-slate-400">0.7x (slower) → 1.3x (faster)</span>
              <span className="rounded-lg bg-violet-500/15 px-2.5 py-1 text-sm font-bold text-violet-200">{Number(draft.speaking_speed).toFixed(1)}x</span>
            </div>
            <input
              type="range" min="0.7" max="1.3" step="0.1"
              value={draft.speaking_speed}
              onChange={(e) => update({ speaking_speed: Number(e.target.value) })}
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="label">Tone of Voice</div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {TONES.map(({ id, label, desc, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => update({ tone: id })}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    draft.tone === id
                      ? 'border-violet-500/60 bg-violet-500/15 ring-1 ring-violet-500/30'
                      : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${draft.tone === id ? 'text-violet-300' : 'text-slate-500'}`} />
                  <p className="mt-2 text-xs font-semibold text-white">{label}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Voices */}
        <div className="card p-5">
          <div className="mb-1 flex items-center gap-2 text-sm font-bold text-white"><SlidersHorizontal className="h-4 w-4 text-blue-300" /> Voice Profile</div>
          <p className="mb-4 text-[11px] text-slate-500">Active Vapi Voices V2 · multilingual Hindi/English support</p>
          <div className="space-y-2.5">
            {VOICES.map((v) => (
              <div
                key={v.id}
                onClick={() => update({ voice: v.id })}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-all ${
                  draft.voice === v.id
                    ? 'border-violet-500/60 bg-violet-500/15 ring-1 ring-violet-500/30'
                    : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-white">{v.label} <span className="ml-1 font-normal text-slate-500">{v.accent}</span></p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{v.description}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); preview(v); }}
                  className="btn-ghost shrink-0 px-3 py-1.5 text-[11px]"
                  aria-label={`Preview ${v.label} voice`}
                >
                  <Play className={`h-3.5 w-3.5 ${previewing === v.id ? 'text-emerald-300' : 'text-violet-300'}`} />
                  {previewing === v.id ? 'Playing' : 'Preview'}
                </button>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-slate-500">Preview uses your browser's speech synthesis as a sample. The live call uses the selected Vapi voice.</p>
        </div>

        {/* Language + reply length */}
        <div className="card space-y-5 p-5">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white"><Globe className="h-4 w-4 text-emerald-300" /> Language Selection</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  onClick={() => update({ language: lang })}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    draft.language === lang
                      ? 'border-violet-500/60 bg-violet-500/15 text-white'
                      : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:border-white/20'
                  }`}
                >{lang}</button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Auto uses Deepgram Nova 3 multi-language STT & Vapi V2 auto voice detection.</p>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white"><MessageSquareText className="h-4 w-4 text-amber-300" /> Reply Length</div>
            <div className="grid grid-cols-2 gap-2">
              {['Short', 'Detailed'].map((len) => (
                <button
                  key={len}
                  onClick={() => update({ reply_length: len })}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    draft.reply_length === len
                      ? 'border-violet-500/60 bg-violet-500/15 text-white'
                      : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:border-white/20'
                  }`}
                >{len === 'Short' ? 'Short (1–2 sentences)' : 'Detailed (complete answers)'}</button>
              ))}
            </div>
          </div>
        </div>

        {/* Custom instructions */}
        <div className="card p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white"><Sparkles className="h-4 w-4 text-violet-300" /> Custom Instructions</div>
          <p className="mb-3 text-[11px] text-slate-500">Appended to Aria's system prompt. Company policies always take precedence.</p>
          <textarea
            rows={7}
            maxLength={1500}
            value={draft.custom_instructions || ''}
            onChange={(e) => update({ custom_instructions: e.target.value })}
            placeholder="e.g. Always greet customers with 'Namaste' before answering."
            className="input resize-none"
          />
          <div className="mt-1 text-right text-[10px] text-slate-500">{(draft.custom_instructions || '').length} / 1500</div>
        </div>
      </div>

      {message && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">{message} <button className="ml-2 font-semibold underline" onClick={() => onNavigate('live')}>Go to Live Voice Agent</button></div>}
      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</div>}
    </div>
  );
}
