# ARIA — Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Browser (Vercel · React 18 + Vite + Tailwind)"]
    UI["Pages: Dashboard · Live Voice Agent · Control Panel<br/>Orders · Call History · Human Handoff · Settings"]
    Hook["useVoiceAgent hook<br/>MediaRecorder · VAD · waveform · transcript · latency"]
    Audio["Web Audio analyser · Audio playback<br/>browser hi-IN TTS fallback for Hindi"]
    UI --> Hook --> Audio
  end

  subgraph Backend["Express REST API (Render · Node.js) — holds all secrets"]
    MW["Helmet · CORS · Zod validation"]
    Routes["/api/groq/transcribe · /api/groq/chat · /api/groq/speak<br/>/api/orders · /api/calls · /api/handoffs · /api/settings · /api/analytics"]
    Policy["Authoritative services<br/>ariaPrompt · orderService · policies · groqTools"]
    Repo["Store interface<br/>SupabaseStore | MemoryStore"]
    MW --> Routes --> Policy --> Repo
  end

  Groq["Groq API (GROQ_API_KEY server-side)<br/>whisper-large-v3-turbo STT<br/>llama-3.3-70b-versatile + tool calling<br/>canopylabs/orpheus-v1-english TTS"]

  DB[("Supabase PostgreSQL<br/>orders · calls · call_transcripts<br/>agent_settings · handoffs<br/>RLS: anon revoked")]

  Hook -->|"base64 audio / text (no secrets)"| MW
  Policy <-->|"HTTPS Bearer GROQ_API_KEY"| Groq
  Audio -->|"WAV chunks for playback"| Hook
  Repo -->|"service_role key"| DB
```

## Request flows

**Voice turn:** microphone audio (`MediaRecorder`) → `POST /api/groq/transcribe` (`whisper-large-v3-turbo`, multilingual) → `POST /api/groq/chat` (ARIA system prompt from saved `agent_settings` + Groq `llama-3.3-70b-versatile` + server-side tools) → `POST /api/groq/speak` (Orpheus English TTS, sentence-chunked ≤200 chars) → browser WAV playback. Hindi/Devanagari replies use browser `hi-IN` `speechSynthesis` because Groq Orpheus has no Hindi voice. The Web Audio analyser drives the live waveform, VAD turn detection, barge-in interruption count, and the 10s check-in / 30s silence end.

**Verified order lookup:** caller gives Order ID + last 4 phone digits → Groq requests `get_order_details` → Express executes it against the store → private fields are returned only when `verified: true` → Groq reads the verified result aloud.

**Cancellation:** `get_order_details` verification → explicit customer "yes" → Groq requests `cancel_order` with `verified: true, confirmed: true` → Express re-checks verification and fetches current `status` → only `Processing` becomes `Cancelled`; all other statuses return `NOT_CANCELLABLE` → Groq speaks the actual backend result.

**Human escalation:** `transfer_to_human` → Express inserts `handoffs` row (`status: pending`) → visible on Dashboard & Human Handoff page. Simulated ticket, not a telephone transfer.

**Security:** no Groq or Supabase secret is ever sent to the browser; all provider calls originate from Express.

Open [architecture.mermaid](architecture.mermaid) in any Mermaid viewer, or [architecture.svg](architecture.svg) for a rendered diagram.
