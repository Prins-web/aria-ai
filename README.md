# ARIA — AI Real-time Intelligent Assistant

**Aura Skincare · Intelligent Conversations. Better Customer Experiences.**

ARIA is a full-stack AI voice customer support platform built for the Datastraw AI Voice Agent assessment. Customers speak naturally in **English, Hindi, or Hinglish** through Vapi's Web SDK; a policy-enforced Express backend verifies identity, enforces business rules, executes three real function tools, and persists every call, transcript, handoff and setting.

---

## Features

| Area | What is implemented |
| --- | --- |
| **Live Voice Agent** | Real `@vapi-ai/web` integration, browser mic preflight & permission errors, live waveform, listening/thinking/speaking states, live transcript, response-time measurement, interruption counter, silence check-in, error handling |
| **Multilingual** | Deepgram Nova 3 `multi` STT (auto-detects English/Hindi/Hinglish), Vapi Voices V2 `language: auto`, language-aware system prompt, language selection (Auto/English/Hindi/Hinglish) |
| **Agent Control Panel** | Speaking speed 0.7x–1.3x, 3 tones, 3 Vapi voices with browser preview, language, reply length, custom instructions, Save/Reset persisted to DB |
| **3 Backend Tools** | `get_order_details` (4-digit phone verification), `cancel_order` (verified + explicit confirmation + Processing-only DB check), `transfer_to_human` (creates handoff ticket) wired to Vapi via real `tool-calls` webhook |
| **Business Policies** | Exact shipping, returns, damaged goods, cancellation, COD, manager-only discounts, no-medical-advice rules enforced in backend code |
| **Orders** | 6 assessment orders, search, detail view, masked phone digits, passwordless demo reset |
| **Call History** | Full persisted calls + transcripts + summary, intent, language, sentiment, tools used, verification & resolution status, search & filters |
| **Human Handoff** | Simulated support queue with customer details, verified order info, reason, summary, status workflow |
| **Manager Analytics** | Total calls, resolutions, resolution %, pending handoffs, top intents, call volume chart, language donut — all computed from DB records |
| **Settings Page** | Live backend/Supabase/Vapi configuration status and environment guidance |
| **Security** | No private keys in frontend, backend Zod validation, Helmet, CORS allowlist, Supabase RLS revoking anon/authenticated access, optional Vapi webhook secret |

---

## Architecture

```mermaid
flowchart LR
  Browser[React + Vite + Tailwind<br/>@vapi-ai/web] -->|WebRTC audio & events| Vapi[Vapi Cloud<br/>Deepgram Nova 3 · LLM · Vapi Voices V2]
  Browser -->|REST /api| Express
  Vapi -->|POST tool-calls webhook| Express[Express REST API<br/>Validation · Policies · Tools]
  Express -->|service_role key| Supabase[(Supabase PostgreSQL<br/>orders · calls · call_transcripts<br/>agent_settings · handoffs)]
  Express -.->|DEMO_MODE / no keys| Memory[(In-memory demo store<br/>6 seeded orders)]
```

See [docs/architecture.md](docs/architecture.md) for details and a standalone diagram.

### Project structure

```
├── frontend/                 # React 18 + Vite + Tailwind CSS + Lucide + @vapi-ai/web
│   ├── src/pages/            # Dashboard, LiveVoiceAgent, ControlPanel, OrderManagement,
│   │                         # CallHistory, HumanHandoff, SettingsPage
│   ├── src/components/       # Layout, UI, Charts, Waveform
│   ├── src/hooks/            # useVapiCall (real SDK events & persistence)
│   ├── src/services/         # api.js, vapiConfig.js (assistant builder), policies.js
│   └── .env.example
├── backend/                  # Node + Express REST API
│   ├── src/routes/           # index.js
│   ├── src/controllers/      # orders, tools, calls, handoffs, settings
│   ├── src/services/         # orderService, policies, callService, handoffService, settingsService
│   ├── src/tools/            # vapiTools.js (tool definitions + webhook handler)
│   ├── src/db/               # supabaseStore.js, memoryStore.js, seed.js, index.js
│   ├── src/middleware/       # security.js, vapiAuth.js
│   ├── src/config/           # env.js
│   └── tests/                # business.test.js (node:test)
├── supabase/migrations/      # 001_initial_schema.sql, 002_seed_and_reset.sql
├── docs/                     # architecture.md, architecture.mermaid, TESTING.md
├── archive/                  # Earlier LiveKit/Next.js prototype (preserved, unused)
└── DECISIONS.md
```

---

## What you need (credentials)

To run a **real voice call**, you need:

1. **Vapi Public API Key** (`pk_...`) from [dashboard.vapi.ai](https://dashboard.vapi.ai) → `VITE_VAPI_PUBLIC_KEY` in `frontend/.env`.
   - Browser calls work with the public key alone when sending an inline assistant config (ARIA does this by default).
   - Your Vapi org needs access to the providers used in the inline config: **Deepgram Nova 3** STT, **OpenAI gpt-4o** (or set `VITE_VAPI_MODEL`), and **Vapi Voices V2** (`Naina`, `Sagar`, `Layla`).
2. **Publicly reachable HTTPS backend URL** for Vapi's `tool-calls` webhook (e.g. Render, ngrok, or `vapi listen` + tunnel) → `VITE_BACKEND_PUBLIC_URL` and `VAPI_SERVER_TOOL_URL`. Without this, voice works but order tools cannot be called by Vapi.
3. **Supabase project** (free tier is fine) for persistent PostgreSQL → `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`, plus run the two SQL migrations.

**If these are not provided**, the application still starts with an in-memory demo store seeded with the 6 orders, all REST APIs and automated tests pass, and the Live Voice page clearly states that the Vapi public key is missing — no voice functionality is faked.

---

## Installation & local execution

Requires **Node 18+** (tested on Node 26).

```bash
# 1. Install dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. Configure environment
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Fill in VITE_VAPI_PUBLIC_KEY and (optionally) Supabase credentials

# 3. Supabase setup (optional but recommended)
# Run supabase/migrations/001_initial_schema.sql then 002_seed_and_reset.sql
# in Supabase Dashboard → SQL Editor.

# 4. Run both servers (two terminals)
npm run dev:backend     # http://localhost:4000
npm run dev:frontend    # http://localhost:5173
```

Vite proxies `/api` to `http://localhost:4000` in development (`VITE_PROXY_TARGET` overrides the target).

For live voice tool calls locally, expose the backend with a tunnel:

```bash
ngrok http 4000
# Set VITE_BACKEND_PUBLIC_URL and VAPI_SERVER_TOOL_URL to the https ngrok URL
```

---

## Testing

```bash
npm test                       # 16 automated backend tests (node:test)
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
- official Vapi `tool-calls` webhook format and HTTP 200 `{ results }` response
- demo data reset

Manual voice scenarios and status are documented in **[docs/TESTING.md](docs/TESTING.md)**.

---

## Deployment

| Layer | Platform | Notes |
| --- | --- | --- |
| Frontend | **Vercel** | Framework preset Vite, root `frontend`, build `npm run build`, output `dist`. Set `VITE_*` env vars. |
| Backend | **Render** | Web Service, root `backend`, build `npm install`, start `npm start`. Set `PORT`, `CORS_ORIGIN` (Vercel URL), Supabase + Vapi secrets. |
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

- `VITE_VAPI_PUBLIC_KEY` is the **only** Vapi key in frontend code. Private keys and the Supabase service-role key are never bundled.
- Supabase RLS is enabled on all 5 tables and `anon`/`authenticated` roles have all privileges revoked; all DB access goes through Express.
- Customer phone numbers are stored only as the last 4 verification digits; UI masks them.
- `VAPI_WEBHOOK_SECRET` enables `x-vapi-secret` verification on `/api/vapi/tools`.
- CORS is restricted to `CORS_ORIGIN` in production.
- Audio recordings are **not** stored; only call metadata and text transcripts are persisted.
