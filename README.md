# ARIA — AI Real-time Intelligent Assistant

**Aura Skincare · Intelligent Conversations. Better Customer Experiences.**

ARIA is a full-stack AI voice customer support platform built for the Datastraw AI Voice Agent assessment. Customers speak naturally in **English, Hindi, or Hinglish**; the browser captures microphone audio, a policy-enforced Express backend calls **Groq** for Whisper speech-to-text, LLM reasoning with server-side tools, and Orpheus text-to-speech, then persists every call, transcript, handoff and setting.

`GROQ_API_KEY` lives **only** in `backend/.env` — it is never shipped to the browser.

---

## Features

| Area | What is implemented |
| --- | --- |
| **Live Voice Agent** | Real browser `MediaRecorder` + Web Audio analyser, Groq Whisper STT → Groq LLM → Groq Orpheus TTS voice loop, mic preflight & permission errors, live waveform, listening/thinking/speaking states, live transcript, response-time measurement, interruption detection, 10s silence check-in / 30s silence end, error handling |
| **Multilingual** | Groq `whisper-large-v3-turbo` multilingual STT (English/Hindi/Hinglish), language-aware system prompt, language selection (Auto/English/Hindi/Hinglish). Hindi replies use browser `hi-IN` TTS because Groq Orpheus supports English/Arabic only |
| **Agent Control Panel** | Speaking speed 0.7x–1.3x (browser TTS `rate` + prompt pacing guidance), 3 tones, 3 Groq Orpheus voices with browser preview, language, reply length, custom instructions, Save/Reset persisted to DB |
| **3 Backend Tools** | `get_order_details` (4-digit phone verification), `cancel_order` (verified + explicit confirmation + Processing-only DB check), `transfer_to_human` (creates handoff ticket), executed by the Groq tool-calling loop entirely on the server |
| **Business Policies** | Exact shipping, returns, damaged goods, cancellation, COD, manager-only discounts, no-medical-advice rules enforced in backend code |
| **Orders** | 6 assessment orders, search, detail view, masked phone digits, passwordless demo reset |
| **Call History** | Full persisted calls + transcripts + summary, intent, language, sentiment, tools used, verification & resolution status, search & filters |
| **Human Handoff** | Simulated support queue with customer details, verified order info, reason, summary, status workflow |
| **Manager Analytics** | Total calls, resolutions, resolution %, pending handoffs, top intents, call volume chart, language donut — all computed from DB records |
| **Settings Page** | Live backend/Supabase/Groq configuration status and environment guidance |
| **Security** | No private keys in frontend, backend Zod validation, Helmet, CORS allowlist, Supabase RLS revoking anon/authenticated access |

---

## Architecture

```mermaid
flowchart LR
  Browser[React + Vite + Tailwind<br/>MediaRecorder · Web Audio · Audio] -->|base64 audio / text| Express[Express REST API<br/>Validation · Policies · Tools]
  Express -->|Whisper STT · Chat + tools · Orpheus TTS| Groq[Groq API<br/>whisper-large-v3-turbo · llama-3.3-70b-versatile · Orpheus]
  Express -->|service_role key| Supabase[(Supabase PostgreSQL<br/>orders · calls · call_transcripts<br/>agent_settings · handoffs)]
  Express -.->|DEMO_MODE / no keys| Memory[(In-memory demo store<br/>6 seeded orders)]
  Browser -->|hi-IN fallback for Hindi| BrowserTTS[Browser SpeechSynthesis]
```

See [docs/architecture.md](docs/architecture.md) for details and a standalone diagram.

### Project structure

```
├── frontend/                 # React 18 + Vite + Tailwind CSS + Lucide
│   ├── src/pages/            # Dashboard, LiveVoiceAgent, ControlPanel, OrderManagement,
│   │                         # CallHistory, HumanHandoff, SettingsPage
│   ├── src/components/       # Layout, UI, Charts, Waveform
│   ├── src/hooks/            # useVoiceAgent (mic/VAD/turn loop + persistence)
│   ├── src/services/         # api.js, groqVoices.js, policies.js
│   └── .env.example
├── backend/                  # Node + Express REST API
│   ├── src/routes/           # index.js
│   ├── src/controllers/      # orders, tools, groq, calls, handoffs, settings
│   ├── src/services/         # orderService, policies, ariaPrompt, groqService,
│   │                         # callService, handoffService, settingsService
│   ├── src/tools/            # groqTools.js (3 tool schemas + execution)
│   ├── src/db/               # supabaseStore.js, memoryStore.js, seed.js, index.js
│   ├── src/middleware/       # security.js
│   ├── src/config/           # env.js
│   └── tests/                # business.test.js (node:test)
├── supabase/migrations/      # 001_initial_schema.sql, 002_seed_and_reset.sql
├── docs/                     # architecture.md, architecture.mermaid, architecture.svg, TESTING.md
├── archive/                  # Earlier LiveKit/Next.js prototype (preserved, unused)
└── DECISIONS.md
```

---

## What you need (credentials)

To run a **real voice call**, you need:

1. **Groq API key** (`gsk_...`) from [console.groq.com/keys](https://console.groq.com/keys) → `GROQ_API_KEY` in `backend/.env`.
   - Powers `whisper-large-v3-turbo` STT, `llama-3.3-70b-versatile` chat/tool calling, and `canopylabs/orpheus-v1-english` TTS (overridable via `GROQ_MODEL`, `GROQ_STT_MODEL`, `GROQ_TTS_MODEL`).
   - Groq Orpheus has no Hindi voice; Hindi replies use the browser's `hi-IN` `speechSynthesis` voice if available.
2. **Optional Supabase project** for persistent PostgreSQL → `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`, plus run the two SQL migrations.

**No public HTTPS tunnel is needed** for local testing: the browser talks directly to `localhost:4000` (Vite proxies `/api`), and Express holds the Groq key. For a deployed frontend on Vercel + backend on Render, set `VITE_API_BASE_URL` to your Render `/api` URL and add that Vercel origin to `CORS_ORIGIN`.

**If credentials are not provided**, the application still starts with an in-memory demo store seeded with the 6 orders, all REST APIs and automated tests pass, and the Live Voice page clearly states that `GROQ_API_KEY` is missing — no voice functionality is faked.

---

## Installation & local execution

Requires **Node 18+** (tested on Node 26) and a Chromium-based browser for `MediaRecorder` audio capture.

```bash
# 1. Install dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. Configure environment
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Add GROQ_API_KEY=gsk_... to backend/.env

# 3. Supabase setup (optional but recommended)
# Run supabase/migrations/001_initial_schema.sql then 002_seed_and_reset.sql
# in Supabase Dashboard → SQL Editor.

# 4. Run both servers (two terminals)
npm run dev:backend     # http://localhost:4000
npm run dev:frontend    # http://localhost:5173
```

Open **http://localhost:5173** → **Live Voice Agent** → click the mic and speak.

---

## Testing

```bash
npm test                       # 19 automated backend tests (node:test)
npm run build                  # production frontend build
```

Automated tests cover:
- correct / incorrect phone verification, invalid order ID
- ORD-103 successful cancellation; rejected cancellations for ORD-101, 102, 104, 105, 106
- missing verification / missing confirmation rejection
- exact business policy responses (shipping, returns, damaged, discounts, medical, COD)
- `transfer_to_human` handoff + dashboard analytics
- settings validation & persistence
- call history + transcript persistence + analytics from real records
- Groq tool-calling loop with mocked Groq responses (verified lookup + policy-enforced cancellation), missing-key 503, and 200-char TTS chunking
- demo data reset

Manual voice scenarios and status are documented in **[docs/TESTING.md](docs/TESTING.md)**.

---

## Deployment

| Layer | Platform | Notes |
| --- | --- | --- |
| Frontend | **Vercel** | Framework preset Vite, root `frontend`, build `npm run build`, output `dist`. Set `VITE_API_BASE_URL` to the backend `/api` URL. |
| Backend | **Render** | Web Service, root `backend`, build `npm install`, start `npm start`. Set `PORT`, `CORS_ORIGIN` (Vercel URL), `GROQ_API_KEY`, Supabase keys. |
| Database | **Supabase** | Run migrations; keep service-role key on Render only. |
| Source | **GitHub** | `.gitignore` excludes `.env`, `node_modules`, `dist`. |

```bash
git init
git add .
git commit -m "ARIA: AI voice customer support for Aura Skincare"
git branch -M main
git remote add origin https://github.com/<you>/aria-aura-skincare.git
git push -u origin main
```

---

## Security notes

- `GROQ_API_KEY` and the Supabase service-role key exist **only** in `backend/.env`; frontend bundles contain no secrets.
- Supabase RLS is enabled on all 5 tables and `anon`/`authenticated` roles have all privileges revoked; all DB access goes through Express.
- Customer phone numbers are stored only as the last 4 verification digits; UI masks them.
- CORS is restricted to `CORS_ORIGIN` in production.
- Only call metadata and text transcripts are persisted; no audio recordings are stored.
