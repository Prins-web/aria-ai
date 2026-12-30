# ARIA — Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Browser (Vercel · React 18 + Vite + Tailwind)"]
    UI["Pages: Dashboard · Live Voice Agent · Control Panel<br/>Orders · Call History · Human Handoff · Settings<br/>GroqKeySetup: GROQ API KEY HERE"]
    Hook["useVoiceAgent hook<br/>MediaRecorder · VAD · waveform · transcript · latency"]
    Audio["Web Audio analyser · Audio playback<br/>browser hi-IN TTS fallback for Hindi"]
    UI --> Hook --> Audio
  end

  subgraph Backend["Express REST API (Render · Node.js) — holds GROQ_API_KEY"]
    MW["Helmet · CORS · Zod validation"]
    Routes["/api/groq/key · /api/groq/transcribe · /api/groq/chat · /api/groq/speak<br/>/api/orders · /api/calls · /api/handoffs · /api/settings · /api/analytics"]
    Policy["Authoritative services<br/>ariaPrompt · orderService · policies · groqTools"]
    Repo["MemoryStore<br/>6 seeded orders · calls · transcripts · handoffs · settings"]
    MW --> Routes --> Policy --> Repo
  end

  Groq["Groq API (GROQ_API_KEY server-side)<br/>whisper-large-v3-turbo STT<br/>openai/gpt-oss-120b + tool calling<br/>canopylabs/orpheus-v1-english TTS"]

  Hook -->|"base64 audio / text (no secrets)"| MW
  Policy <-->|"HTTPS Bearer GROQ_API_KEY"| Groq
  Audio -->|"WAV chunks for playback"| Hook
```

## Request flows

**Key setup:** paste `gsk_...` in Settings (or the Live Voice Agent setup card) → `PUT /api/groq/key` verifies the key with Groq `GET /models`, writes `GROQ_API_KEY` to `backend/.env` and updates the live runtime value. Only a masked hint (`gsk_••••••••1234`) is returned to the browser.

**Voice turn:** microphone audio (`MediaRecorder`) → `POST /api/groq/transcribe` (`whisper-large-v3-turbo`, multilingual) → `POST /api/groq/chat` (ARIA system prompt from saved `agent_settings` + Groq `openai/gpt-oss-120b` + server-side tools) → `POST /api/groq/speak` (Orpheus English TTS, sentence-chunked ≤200 chars) → browser WAV playback. Hindi/Devanagari replies use browser `hi-IN` `speechSynthesis` because Groq Orpheus has no Hindi voice. The Web Audio analyser drives the live waveform, VAD turn detection, barge-in interruption count, and the 10s check-in / 30s silence end.

**Verified order lookup:** caller gives Order ID + last 4 phone digits → Groq requests `get_order_details` → Express executes it against the store → private fields are returned only when `verified: true` → Groq reads the verified result aloud.

**Cancellation:** `get_order_details` verification → explicit customer "yes" → Groq requests `cancel_order` with `verified: true, confirmed: true` → Express re-checks verification and fetches current `status` → only `Processing` becomes `Cancelled`; all other statuses return `NOT_CANCELLABLE` → Groq speaks the actual backend result.

**Human escalation:** `transfer_to_human` → Express inserts `handoffs` row (`status: pending`) → visible on Dashboard & Human Handoff page. Simulated ticket, not a telephone transfer.

**Security:** the Groq secret is never sent to other visitors or bundled into the browser; all provider calls originate from Express.

Open [architecture.mermaid](architecture.mermaid) in any Mermaid viewer, or [architecture.svg](architecture.svg) for a rendered diagram.
