# ARIA — Engineering Decisions

## Target users

1. **Aura Skincare customers** — callers using a browser microphone who need order status, shipping/return/damaged-product policy answers, cancellation, or human escalation in English, Hindi, or Hinglish. They should never have to remember complex menu options, and their private order data must only be revealed after 4-digit phone verification.
2. **Support supervisors / managers** — monitor call volume, resolution rate, pending handoffs, recurring intents, language distribution, full transcripts, and the handoff queue from the dashboard.
3. **Support agents** — work the simulated handoff queue with verified order context and conversation summaries.
4. **System administrators** — tune Aria's voice/tone/speed/language/instructions, paste the single Groq API key, and verify Groq configuration status.

---

## Three technical decisions and alternatives rejected

### 1. Groq-powered voice loop with a single server-side API key

**Chosen:** The browser records microphone audio with `MediaRecorder`, sends base64 clips to `POST /api/groq/transcribe` (`whisper-large-v3-turbo`, multilingual), then `POST /api/groq/chat` (`openai/gpt-oss-120b` + saved `agent_settings` prompt + server-side tools), then `POST /api/groq/speak` (`canopylabs/orpheus-v1-english` TTS) and plays the returned WAV chunks. Voice activity is detected with a Web Audio `AnalyserNode`; user speech during playback cancels audio and increments the interruption counter. Settings are read from the store on every chat turn, so saved Control Panel changes apply immediately to the next turn. `GROQ_API_KEY` is the **only** credential: it can be pasted in the Settings page (`PUT /api/groq/key`, verified against Groq `/models`, written atomically to `backend/.env` and applied at request time without a restart) or set directly in `backend/.env`. Code lives in `frontend/src/hooks/useVoiceAgent.js`, `frontend/src/components/GroqKeySetup.jsx`, `backend/src/services/groqService.js`, `backend/src/config/groqKey.js` and `backend/src/services/ariaPrompt.js`.

**Alternatives rejected:**
- *Putting `GROQ_API_KEY` in `frontend/.env` (`VITE_*`)*: any `VITE_` variable is embedded in the production bundle and would leak the paid secret to every visitor. All Groq calls go through Express, and the UI only ever receives a masked key hint.
- *Vapi Web SDK / LiveKit / Sarvam / other provider keys*: removed so a single Groq key powers STT, LLM and TTS with no other provider addresses or credentials.
- *Claiming Groq Hindi TTS*: Groq Orpheus supports English and Arabic only, so Hindi/Devanagari replies use the browser's `hi-IN` `speechSynthesis` voice as an explicit fallback; Orpheus has a 200-character input limit per request, handled by sentence-boundary chunking.

### 2. Authoritative business rules in Express + Groq tool-calling loop

**Chosen:** All identity verification and cancellation eligibility live in `backend/src/services/orderService.js`. `backend/src/tools/groqTools.js` defines 3 OpenAI-compatible function tools; `chatWithTools()` executes any requested tool server-side, feeds the JSON result back to Groq for up to 4 rounds, and returns only the final reply + tools used. A business rejection (`NOT_CANCELLABLE`, `NOT_VERIFIED`, `VERIFICATION_FAILED`) is returned as tool result data that the model must obey.

**Alternatives rejected:**
- *Client-side function calling in React*: would expose order lookup/cancellation logic and data to the browser; violates the security requirement.
- *Trusting an AI-generated `can_cancel` boolean*: rejected because the model can be prompt-injected or hallucinate. `cancel_order` re-checks verification and reads current `status` from the store before allowing `Processing → Cancelled`.

### 3. Seeded in-memory store with Groq as the only external dependency

**Chosen:** `MemoryStore` seeds the exact 6 assessment orders and persists calls, transcripts, agent settings and handoffs for the lifetime of the process, so the app runs locally with **only** `GROQ_API_KEY` and no external database credentials or addresses. Demo reset restores the original seed data.

**Alternatives rejected:**
- *Requiring an external database key to run*: would block local development and assessment testing before any credentials are supplied, and adds a second secret to manage.
- *Persisting private customer data in the browser*: would expose order details and transcripts publicly; all state stays behind the Express API.

---

## One AI coding mistake and how it was detected

**Mistake:** During the Groq migration, `groqService.js` computed `hasGroq` once at module import from `process.env.GROQ_API_KEY`. When automated tests injected a mock Groq `fetch` to verify the server-side tool-calling loop, `requireGroq()` still threw `503 GROQ_NOT_CONFIGURED` and two new tests failed:

```
AssertionError [ERR_ASSERTION]: 503 !== 200
```

**Detection & fix:** The failing tests proved the guard used a stale module-load snapshot rather than the live key. `requireGroq()` now uses `liveGroqKey()` / `hasGroq()` at request time via `backend/src/config/env.js`, so mocks can exercise the real tool loop, keys saved from the Settings UI apply immediately, placeholder values are rejected, and missing-key tests still assert an honest 503. All 19 backend tests pass afterwards.

*(Historical context: in the earlier Vapi prototype, an automated test using the real `tool-calls` webhook payload caught two defects — the webhook response shape and a missing auto-created call row. Vapi was later removed per user request, followed by all other non-Groq providers.)*

---

## What could break first with 50 concurrent calls

1. **Groq rate limits / TTS latency:** 50 simultaneous turns share one Groq key across Whisper STT, LLM, and Orpheus TTS; long replies are split into multiple ≤200-char TTS requests. Fix: apply for higher Groq rate limits, keep prompts short (`Short` reply length default), and queue TTS chunks with clear load errors.
2. **In-memory store is process-local:** 50 concurrent calls hitting multiple Render instances or a server restart would lose state and diverge between instances. Fix: run a single backend instance or plug in a persistent store behind the same `getStore()` interface.
3. **Write amplification on transcript persistence:** every final transcript line performs an INSERT into the in-memory store; 50 calls × ~20 turns = 1,000 writes. Fix: batch transcript writes (queue + flush).
