# ARIA — Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Browser (Vercel · React 18 + Vite + Tailwind)"]
    UI["Pages: Dashboard · Live Voice Agent · Control Panel<br/>Orders · Call History · Human Handoff · Settings"]
    Hook["useVapiCall hook<br/>events · status · transcript · response time"]
    SDK["@vapi-ai/web"]
    UI --> Hook --> SDK
  end

  subgraph Vapi["Vapi AI Platform"]
    STT["Deepgram Nova 3<br/>language: multi"]
    LLM["OpenAI gpt-4o<br/>ARIA personality + policies"]
    TTS["Vapi Voices V2<br/>Naina · Sagar · Layla<br/>language: auto"]
    Tools["Function Tools<br/>server.url"]
    STT --> LLM --> TTS
    LLM --> Tools
  end

  subgraph Backend["Express REST API (Render · Node.js)"]
    MW["Helmet · CORS · Zod validation<br/>optional x-vapi-secret"]
    Routes["/api/orders · /api/calls · /api/handoffs<br/>/api/settings · /api/analytics · /api/vapi/tools"]
    Policy["Business policy service<br/>Order verification & cancellation"]
    Repo["Store interface<br/>SupabaseStore | MemoryStore"]
    MW --> Routes --> Policy --> Repo
  end

  DB[("Supabase PostgreSQL<br/>orders · calls · call_transcripts<br/>agent_settings · handoffs<br/>RLS: anon revoked")]

  SDK <-->|"WebRTC audio + clientMessages"| Vapi
  Tools -->|"POST tool-calls<br/>HTTP 200 { results }"| Routes
  UI -->|"REST /api"| MW
  Repo -->|"service_role key"| DB
```

## Request flows

**Voice turn:** microphone audio → Vapi Deepgram Nova 3 (`multi`) → LLM with ARIA system prompt + saved settings → Vapi Voices V2 TTS → browser audio. Client events (`transcript`, `speech-update`, `user-interrupted`, `volume-level`) drive live status, waveform, response time, interruption count and transcript persistence.

**Verified order lookup:** caller gives Order ID + last 4 phone digits → LLM calls `get_order_details` → Vapi POSTs `tool-calls` to `/api/vapi/tools` → Express verifies digits in DB → returns flat-string JSON result → LLM reads verified details aloud. Private details are never included when `verified: false`.

**Cancellation:** `get_order_details` verification → explicit customer "yes" → LLM calls `cancel_order` with `verified: true, confirmed: true` → Express re-checks verification and fetches current `status` → only `Processing` becomes `Cancelled`; all other statuses return `NOT_CANCELLABLE` → LLM speaks the actual backend result.

**Human escalation:** `transfer_to_human` → Express inserts `handoffs` row (`status: pending`), marks call `handoff` → visible on Dashboard & Human Handoff page. Simulated ticket, not a telephone transfer.

**Silence & interruption:** `silenceTimeoutSeconds: 30`, `maxDurationSeconds: 600`, and `customer.speech.timeout` hook (10s check-in, max 2 triggers, reset on user speech). Barge-in is detected via `user-interrupted` client message and counted in the Live Voice UI.

Open [architecture.mermaid](architecture.mermaid) in any Mermaid viewer, or [architecture.svg](architecture.svg) for a rendered diagram.
