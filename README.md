# ARIA — AI Real-time Intelligent Assistant

**Aura Skincare · Intelligent Conversations. Better Customer Experiences.**

ARIA is a full-stack AI voice customer support application. Customers speak naturally in **English, Hindi, or Hinglish**; the browser captures microphone audio, a policy-enforced Express backend calls **Groq** for Whisper speech-to-text and LLM reasoning with server-side tools, a female voice reads the reply aloud, and every call, transcript, handoff and setting is stored in a seeded in-memory store.

**Only one credential is needed: `GROQ_API_KEY`.** Paste it in the **Settings** page (`GROQ API KEY HERE`) or set it in `backend/.env` / your hosting environment variables. It lives **only on the server** and is never bundled into the browser.

---

## Table of contents

1. [Features](#features)
2. [Architecture & project structure](#architecture--project-structure)
3. [What you need](#what-you-need)
4. [Local setup](#local-setup)
5. [Testing](#testing)
6. [API reference](#api-reference)
7. [Deploy to GitHub — step by step](#deploy-to-github--step-by-step)
8. [Deploy to Vercel — step by step](#deploy-to-vercel--step-by-step)
9. [Alternative: Vercel + Render](#alternative-vercel--render)
10. [Security notes](#security-notes)
11. [Troubleshooting](#troubleshooting)
12. [Additional docs](#additional-docs)

---

## Features

| Area | What is implemented |
| --- | --- |
| **Groq API Key Setup** | Paste `gsk_...` in Settings or the Live Voice Agent setup card; verified live against `GET https://api.groq.com/openai/v1/models`, written atomically to `backend/.env` (server-side only) and applied without a restart. Masked hint returned (`gsk_Htw••••••••wwVz`) with one-click remove. On read-only hosts (Vercel), set the key as an environment variable instead. |
| **Live Voice Agent** | Real `MediaRecorder` + Web Audio analyser loop: Groq Whisper STT → Groq LLM + backend tools → female voice TTS. Adaptive ambient noise floor, echo cancellation / noise suppression, no mic-driven barge-in (so speaker echo and background noise never cut Aria off), 450ms end-of-speech detection, live 3-stage pipeline indicator, waveform, listening/thinking/speaking states, live transcript, response-time metric, 10s silence check-in, 45s silence end, watchdog recovery. |
| **Female Voice (English & Hindi)** | English prefers natural female browser voices (Samantha, Google UK English Female, Victoria, Karen…) and Groq Orpheus female voices (`Hannah` / `Diana`) once Orpheus terms are accepted. Hindi prefers female Hindi voices (`Google हिन्दी`, `Lekha`, `Priya`, `Meera`) and excludes male Hindi voices; if the browser has no usable Hindi voice, Devanagari is romanized and spoken by the female English voice. Punctuation is stripped before synthesis so engines never say "full stop" or "exclamation mark". Agent Control Panel has a **Test Hindi** button and a **Native Hindi / Romanized Hindi** switch. |
| **Multilingual** | Groq `whisper-large-v3-turbo` multilingual STT with a Hindi-aware prompt that preserves order IDs and 4-digit phone codes; language-aware system prompt ensures Hindi/Hinglish customers get natural conversational Hindi in Devanagari and English customers get English. Language selection: Auto / English / Hindi / Hinglish. |
| **Agent Control Panel** | Speaking speed 0.7x–1.3x, 3 tones, 3 voice profiles with browser preview, Hindi female voice test & mode, language, reply length, custom instructions — saved and persisted. |
| **3 Backend Tools** | `get_order_details` (4-digit phone verification), `cancel_order` (verified + explicit confirmation + Processing-only check), `transfer_to_human` (creates handoff ticket). Executed by the Groq tool-calling loop entirely on the server; the LLM never mutates orders directly. |
| **Business Policies** | Exact shipping, returns, damaged goods, cancellation, COD, manager-only discounts, no-medical-advice rules enforced in backend code and the authoritative system prompt. |
| **Orders** | 6 assessment orders, search, detail view, masked phone digits, passwordless demo reset. |
| **Call History** | Full persisted calls + transcripts + summary, intent, language, sentiment, tools used, verification & resolution status, search & filters. |
| **Human Handoff** | Simulated support queue with customer details, verified order info, reason, summary, status workflow. |
| **Manager Analytics** | Total calls, resolutions, resolution %, pending handoffs, top intents, call volume chart, language donut — computed from persisted records. |
| **Settings Page** | Live Groq key & model status, Orpheus terms link, environment setup guidance, enforced policy reference. |
| **Security** | No private keys in frontend, backend Zod validation, Helmet, CORS allowlist. |

---

## Architecture & project structure

```mermaid
flowchart LR
  Browser[React + Vite + Tailwind<br/>MediaRecorder · Web Audio · Female TTS] -->|base64 audio / text| Express[Express REST API<br/>Validation · Policies · Tools]
  Express -->|Whisper STT · Chat + tools · Orpheus TTS| Groq[Groq API<br/>whisper-large-v3-turbo · openai/gpt-oss-120b · Orpheus]
  Express -.->|In-memory store| Memory[(6 seeded orders · calls · handoffs · settings)]
  Browser -->|Female browser voice for Hindi / TTS fallback| BrowserTTS[Browser SpeechSynthesis]
```

```
├── api/                      # Vercel serverless entry point (wraps Express createApp)
├── vercel.json               # Vercel build, install, rewrites /api → api/index.js
├── .vercelignore             # Keeps .env, archive, docs out of Vercel uploads
├── frontend/                 # React 18 + Vite + Tailwind CSS + Lucide
│   ├── src/pages/            # Dashboard, LiveVoiceAgent, ControlPanel, OrderManagement,
│   │                         # CallHistory, HumanHandoff, SettingsPage
│   ├── src/components/       # Layout, UI, Charts, Waveform, GroqKeySetup
│   ├── src/hooks/            # useVoiceAgent (mic/VAD/turn loop + persistence)
│   ├── src/services/         # api.js, groqVoices.js, policies.js
│   └── .env.example
├── backend/                  # Node + Express REST API
│   ├── src/routes/           # index.js
│   ├── src/controllers/      # orders, tools, groq, calls, handoffs, settings
│   ├── src/services/         # orderService, policies, ariaPrompt, groqService,
│   │                         # callService, handoffService, settingsService
│   ├── src/config/           # env.js, groqKey.js (server-side key management)
│   ├── src/tools/            # groqTools.js (3 tool schemas + execution)
│   ├── src/db/               # memoryStore.js, seed.js, index.js
│   ├── src/middleware/       # security.js
│   └── tests/                # business.test.js (node:test)
├── docs/                     # architecture.md, architecture.mermaid, architecture.svg, TESTING.md
├── archive/                  # Earlier prototype (preserved, unused)
└── DECISIONS.md
```

See [docs/architecture.md](docs/architecture.md) for details and a standalone diagram.

---

## What you need

**One Groq API key** (`gsk_...`) from [console.groq.com/keys](https://console.groq.com/keys).

| Variable | Where | Default / Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | Server only (`backend/.env` or host env var) | **Required** for voice. Paste in Settings UI or set in env. |
| `GROQ_MODEL` | Server only | `openai/gpt-oss-120b` (chat + tool calling, `reasoning_effort: low` for fast replies) |
| `GROQ_STT_MODEL` | Server only | `whisper-large-v3-turbo` |
| `GROQ_TTS_MODEL` | Server only | `canopylabs/orpheus-v1-english` (optional; see note below) |
| `PORT` | Server only | `4000` (local backend port) |
| `CORS_ORIGIN` | Server only | `http://localhost:5173` locally; set to your Vercel URL or `*` when deployed |
| `VITE_API_BASE_URL` | Frontend (public, optional) | `/api` (Vite dev proxy locally; same-origin on Vercel) |

**No other API keys or external database addresses are required.** No public HTTPS tunnel is needed for local testing: the browser talks to `localhost:4000` through the Vite `/api` proxy, and Express holds the Groq key.

**Orpheus TTS note:** `canopylabs/orpheus-v1-english` requires a one-time terms acceptance in your Groq console ([accept here](https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english)). Until accepted, ARIA automatically uses a female browser voice so calls still work. Orpheus supports English/Arabic only, so Hindi always uses the female browser Hindi voice (or romanized female fallback).

**Without a key:** the app still starts with the 6 seeded demo orders, all REST APIs and automated tests pass, and the Live Voice page shows the key input — no voice functionality is faked.

---

## Local setup

Requires **Node 18+** (tested on Node 26) and a Chromium-based browser for `MediaRecorder`.

```bash
# 1. Install dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. Configure environment (optional — you can also paste the key in the Settings UI)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Set GROQ_API_KEY=gsk_... in backend/.env

# 3. Run both servers (two terminals)
npm run dev:backend     # http://localhost:4000
npm run dev:frontend    # http://localhost:5173
```

Root scripts:

| Command | What it does |
| --- | --- |
| `npm run dev:backend` | Start Express with `node --watch` on port 4000 |
| `npm run dev:frontend` | Start Vite dev server on port 5173 (proxies `/api` to 4000) |
| `npm run build` | Production frontend build → `frontend/dist` |
| `npm test` | Backend `node:test` suite |

Open **http://localhost:5173** → **Settings** → paste your key into **GROQ API KEY HERE** (or use the setup card on **Live Voice Agent**) → click the mic and speak. Try: *"Hi, I want to check my order ORD-101, last four digits 4321."*

---

## Testing

```bash
npm test          # 21 automated backend tests (node:test)
npm run build     # production frontend build
```

Automated tests cover:
- correct / incorrect phone verification, invalid order ID
- ORD-103 successful cancellation; rejected cancellations for ORD-101, 102, 104, 105, 106
- missing verification / missing confirmation rejection
- exact business policy responses (shipping, returns, damaged, discounts, medical, COD)
- `transfer_to_human` handoff + dashboard analytics
- settings validation & persistence
- call history + transcript persistence + analytics from real records
- Groq tool-calling loop with mocked Groq responses, missing-key 503, and 200-char TTS chunking
- Groq key verification, save, mask, legacy key stripping and remove
- demo data reset

Manual voice scenarios are documented in **[docs/TESTING.md](docs/TESTING.md)**.

---

## API reference

Base path: `/api` (or `VITE_API_BASE_URL`).

| Method & path | Purpose |
| --- | --- |
| `GET /health` | Backend health + masked Groq key status + active models |
| `PUT /api/groq/key` | Verify `apiKey` with Groq, save server-side, apply live, return masked hint |
| `DELETE /api/groq/key` | Remove saved Groq key |
| `POST /api/groq/transcribe` | Base64 audio → Groq Whisper text |
| `POST /api/groq/chat` | Message + history → Groq LLM with server-side tools |
| `POST /api/groq/speak` | Text → Groq Orpheus WAV chunks (English only) |
| `GET /orders`, `POST /orders/reset` | Seeded orders & demo reset |
| `GET/POST /calls`, `GET/PATCH /calls/:id`, `POST /calls/:id/transcripts` | Call records & transcripts |
| `GET /handoffs`, `PATCH /handoffs/:id` | Human handoff queue |
| `GET /analytics` | Dashboard metrics |
| `GET/PUT /settings`, `POST /settings/reset` | Agent settings |

---

## Deploy to GitHub — step by step

> **CRITICAL: never commit your real Groq key.** `backend/.env` is gitignored and currently holds your working `gsk_...` key. Do not use `git add -f backend/.env` or remove `.env` from `.gitignore`.

1. **Check what will be committed** (from `/Users/pro/aria-day1`):
   ```bash
   git status
   git check-ignore -v backend/.env
   ```
   Confirm `backend/.env` is ignored and no real `gsk_...` key appears in staged files.

2. **Create a new repository on GitHub** (https://github.com/new) — e.g. `aria-aura-skincare`. Choose **Private** if you want the key setup hidden, leave "Initialize with README" unchecked (we already have one).

3. **Commit and push:**
   ```bash
   git add .
   git status                      # eyeball the file list once more
   git commit -m "ARIA: Groq-powered voice support agent for Aura Skincare"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/aria-aura-skincare.git
   git push -u origin main
   ```
   If the repo already exists with a different remote, run `git remote set-url origin <URL>` first.

4. **Verify on GitHub:** open the repo, confirm `README.md`, `vercel.json`, `api/index.js`, `frontend/`, and `backend/` are present, and confirm `backend/.env` is **not** there.

5. **If you ever accidentally pushed a real key:** rotate it immediately at [console.groq.com/keys](https://console.groq.com/keys) (delete the old key), then remove it from git history (`git filter-repo` or BFG) and force-push.

---

## Deploy to Vercel — step by step

`vercel.json` in this repo deploys **both** the Vite frontend and the Express API to Vercel: `/api/*` is rewritten to the serverless function `api/index.js`, which uses the same `createApp()` as local development.

1. **Push to GitHub first** (see above), then go to https://vercel.com/new and **Import** your `aria-aura-skincare` repository.

2. **Configure the project:**
   - Framework Preset: **Other** (Vercel uses `installCommand`, `buildCommand`, and `outputDirectory` from `vercel.json`)
   - Root Directory: **./** (repository root)
   - Build Command: `npm --prefix frontend run build`
   - Output Directory: `frontend/dist`
   - Install Command: `npm --prefix frontend install && npm --prefix backend install`

3. **Add Environment Variables** (Project Settings → Environment Variables, for Production and Preview):
   | Key | Value |
   | --- | --- |
   | `GROQ_API_KEY` | your `gsk_...` key from console.groq.com/keys |
   | `CORS_ORIGIN` | your Vercel URL (e.g. `https://aria-aura-skincare.vercel.app`) or `*` for a quick demo |
   | `GROQ_MODEL` | `openai/gpt-oss-120b` (optional, default) |
   | `GROQ_STT_MODEL` | `whisper-large-v3-turbo` (optional, default) |

   **Do not set `VITE_API_BASE_URL`** — on Vercel the frontend calls `/api` on the same origin.

4. **Click Deploy** and wait for the build. Open the Vercel URL.

5. **Verify in the browser:**
   - Settings page shows **Configured** and a masked key hint.
   - Click the mic on **Live Voice Agent**, allow microphone permission, and speak: *"What are your shipping charges?"*
   - Speak Hindi: *"नमस्ते, मेरा ऑर्डर कहाँ है?"* — use **Agent Control Panel → Hindi female voice → Test Hindi** to verify your browser's Hindi female voice.

6. **Important Vercel limitations:**
   - **Read-only filesystem:** the Settings key form can apply a key only for the current serverless instance and cannot write `.env` permanently. Set `GROQ_API_KEY` in Vercel Environment Variables as in step 3; redeploy after changing it.
   - **In-memory store:** calls, transcripts, handoffs and settings reset when a serverless instance reloads or scales. Fine for a demo/assessment; use [Vercel + Render](#alternative-vercel--render) if you need persistent state across sessions.
   - **Cold starts:** the first request after inactivity may take ~1–3s.
   - **Browser TTS:** voice playback depends on the visitor's browser voices. Chrome with Google voices installed gives the best female English and Hindi voices.

7. **Optional custom domain:** Project Settings → Domains → Add Domain.

---

## Alternative: Vercel + Render

If you want persistent in-memory state and a writable `backend/.env` (so the Settings key form persists) without serverless cold starts:

1. Deploy **only the frontend** to Vercel:
   - Root Directory: `frontend` (Framework Preset: **Vite**, Build: `npm run build`, Output: `dist`)
   - Environment variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
2. Deploy the **backend** on [render.com](https://render.com):
   - New → **Web Service** → connect the same GitHub repo
   - Root Directory: `backend`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment variables: `GROQ_API_KEY=gsk_...`, `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`
3. Update `CORS_ORIGIN` on both sides with the real URLs and redeploy.

---

## Security notes

- `GROQ_API_KEY` exists **only on the server** (`backend/.env` or hosting env vars); frontend bundles contain no secrets. The Settings key form sends the key to Express for verification and storage, and the API only ever returns a masked hint.
- `backend/.env`, `.env.local` and `dist` are excluded by `.gitignore`; `backend/.env.example` contains only the placeholder `GROQ_API_KEY=GROQ_API_KEY_HERE`.
- Customer phone numbers are stored only as the last 4 verification digits; UI masks them.
- CORS is restricted to `CORS_ORIGIN` (comma-separated origins supported).
- Only call metadata and text transcripts are persisted; no audio recordings are stored.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "GROQ_API_KEY is not configured" | Add the key in Settings or set `GROQ_API_KEY` in `backend/.env` / Vercel env vars. |
| Groq Orpheus "requires terms acceptance" | One-time acceptance at [console.groq.com/playground?model=canopylabs%2Forpheus-v1-english](https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english). Browser female voice works meanwhile. |
| Hindi reads only "full stop / exclamation mark" or gibberish | Open **Agent Control Panel → Hindi female voice → Test Hindi**. Switch to **Romanized Hindi** if the browser's Hindi voice is broken, or install the Google हिन्दी voice in Chrome. |
| Aria's voice cuts off mid-reply | Automatic mic barge-in is disabled; if it still stops, check browser speech permissions and click **Test Hindi** / a voice **Preview** in Control Panel. |
| "Cannot reach ARIA backend" | Check the backend is running (`npm run dev:backend`), `/api/health` returns 200, and `CORS_ORIGIN` allows your frontend origin. |
| STT garbles phone digits in Hindi | Speak digits clearly one by one; verification intentionally fails if the last 4 digits don't match, so order details are never leaked. |
| Vercel deploy fails | Ensure `vercel.json`, `api/index.js`, `frontend/`, and `backend/` are committed; check Build Logs for missing dependencies. |

---

## Additional docs

- [DECISIONS.md](DECISIONS.md) — architecture and product decisions
- [docs/architecture.md](docs/architecture.md) — detailed flow and diagram
- [docs/TESTING.md](docs/TESTING.md) — manual voice test scenarios
