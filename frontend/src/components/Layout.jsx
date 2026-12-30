import { useState } from 'react';
import {
  LayoutDashboard, Mic, SlidersHorizontal, Package, History,
  Headphones, Settings, Menu, X, Sparkles, Radio, ShieldCheck,
  KeyRound, CheckCircle2, Zap,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'live', label: 'Live Voice Agent', icon: Mic },
  { id: 'control', label: 'Agent Control Panel', icon: SlidersHorizontal },
  { id: 'orders', label: 'Order Management', icon: Package },
  { id: 'history', label: 'Call History', icon: History },
  { id: 'handoffs', label: 'Human Handoff', icon: Headphones },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Layout({ page, setPage, children, callActive, config = {} }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const groqReady = Boolean(config.groqConfigured);

  const navigate = (id) => { setPage(id); setMobileOpen(false); };

  return (
    <div className="min-h-screen flex">
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)} />
      )}
      <aside className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 border-r border-white/[0.07] bg-navy-900/95 backdrop-blur-xl transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-5 py-5 border-b border-white/[0.06]">
            <button onClick={() => navigate('dashboard')} className="flex items-center gap-3 text-left">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 shadow-glow">
                <Sparkles className="h-5 w-5 text-white" />
                {callActive && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-navy-900 animate-pulse" />}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-lg font-extrabold tracking-tight text-white">ARIA</span>
                  <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-300">AI</span>
                </div>
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Aura Skincare</p>
              </div>
            </button>
            <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Workspace</p>
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = page === id;
              return (
                <button
                  key={id}
                  onClick={() => navigate(id)}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-r from-violet-600/25 to-blue-600/10 text-white shadow-inner ring-1 ring-violet-500/30'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                  }`}
                >
                  <Icon className={`h-[18px] w-[18px] ${active ? 'text-violet-300' : 'text-slate-500 group-hover:text-violet-300'}`} />
                  <span className="flex-1 text-left">{label}</span>
                  {id === 'live' && callActive && <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />}
                  {id === 'settings' && !groqReady && <span className="h-2 w-2 rounded-full bg-amber-400" />}
                </button>
              );
            })}
          </nav>

          <div className="mx-3 mb-4 rounded-xl border border-violet-500/20 bg-gradient-to-br from-violet-600/15 to-blue-600/5 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-violet-200">
              <Zap className="h-4 w-4" /> Powered by Groq
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              One API key drives Whisper STT, Llama tools & Orpheus TTS. Identity rules are enforced server-side.
            </p>
          </div>
          <div className="border-t border-white/[0.06] px-5 py-4 text-[11px] text-slate-500">
            <p className="font-semibold text-slate-300 flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> AI Real-time Intelligent Assistant</p>
            <p className="mt-0.5">Intelligent Conversations. Better Customer Experiences.</p>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.06] bg-navy-950/80 px-4 py-3.5 backdrop-blur-xl sm:px-7">
          <div className="flex items-center gap-3">
            <button className="lg:hidden rounded-lg p-2 text-slate-300 hover:bg-white/10" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white sm:text-lg">{NAV_ITEMS.find((n) => n.id === page)?.label}</h1>
              <p className="text-[11px] text-slate-500">Aura Skincare · Customer Support Operations</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            {callActive ? (
              <span className="badge bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live call
              </span>
            ) : (
              <button
                onClick={() => navigate('settings')}
                className={`badge ring-1 transition hover:brightness-125 ${
                  groqReady
                    ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
                }`}
                title={groqReady ? 'Groq API key configured' : 'Add your Groq API key'}
              >
                {groqReady ? <CheckCircle2 className="h-3.5 w-3.5" /> : <KeyRound className="h-3.5 w-3.5" />}
                {groqReady ? 'Groq connected' : 'Add Groq key'}
              </button>
            )}
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-7"><div className="animate-fade-in">{children}</div></main>
      </div>
    </div>
  );
}
