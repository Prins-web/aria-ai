# ARIA — Engineering Decisions

## Target users

1. **Aura Skincare customers** — callers using a browser microphone who need order status, shipping/return/damaged-product policy answers, cancellation, or human escalation in English, Hindi, or Hinglish. They should never have to remember complex menu options, and their private order data must only be revealed after 4-digit phone verification.
2. **Support supervisors / managers** — monitor call volume, resolution rate, pending handoffs, recurring intents, language distribution, full transcripts, and the handoff queue from the dashboard.
3. **Support agents** — work the simulated handoff queue with verified order context and conversation summaries.
4. **System administrators** — tune Aria's voice/tone/speed/language/instructions and verify API & database configuration status.

---

## Three technical decisions and alternatives rejected

### 1. Groq-powered voice loop with the API key strictly on the Express backend

**Chosen:** The browser records microphone audio with `MediaRecorder`, sends base64 clips to `POST /api/groq/transcribe` (`whisper-large-v3-turbo`, multilingual), then `POST /api/groq/chat` (`llama-3.3-70b-versatile` + saved `agent_settings` prompt + server-side tools), then `POST /api/groq/speak` (`canopylabs/orpheus-v1-english` TTS) and plays the returned WAV chunks. Voice activity is detected with a Web Audio `AnalyserNode`; user speech during playback cancels audio and increments the interruption counter. Settings are read from the DB on every chat turn, so saved Control Panel changes apply immediately to the next turn. The code lives in `frontend/src/hooks/useVoiceAgent.js`, `backend/src/services/groqService.js` and `backend/src/services/ariaPrompt.js`.

**Alternatives rejected:**
- *Putting `GROQ_API_KEY` in `frontend/.env` (`VITE_*`)*: any `VITE_` variable is embedded in the production bundle and would leak the paid secret to every visitor. All Groq calls go through Express.
- *Vapi Web SDK*: the assessment brief originally specified Vapi, but the user explicitly asked to remove Vapi and use a Groq API key instead. Vapi was fully removed (`@vapi-ai/web`, Vapi routes, Vapi env vars and Vapi voice names).
- *Claiming Groq Hindi TTS*: Groq Orpheus supports English and Arabic only, so Hindi/Devanagari replies use the browser's `hi-IN` `speechSynthesis` voice as an explicit fallback; Orpheus has a 200-character input limit per request, handled by sentence-boundary chunking.

### 2. Authoritative business rules in Express + Groq tool-calling loop

**Chosen:** All identity verification and cancellation eligibility live in `backend/src/services/orderService.js`. `backend/src/tools/groqTools.js` defines 3 OpenAI-compatible function tools; `chatWithTools()` executes any requested tool server-side, feeds the JSON result back to Groq for up to 4 rounds, and returns only the final reply + tools used. A business rejection (`NOT_CANCELLABLE`, `NOT_VERIFIED`, `VERIFICATION_FAILED`) is returned as tool result data that the model must obey.

**Alternatives rejected:**
- *Client-side function calling in React*: would expose order lookup/cancellation logic and database credentials to the browser; violates the security requirement.
- *Trusting an AI-generated `can_cancel` boolean*: rejected because the model can be prompt-injected or hallucinate. `cancel_order` re-checks verification and reads current `status` from PostgreSQL/MemoryStore before allowing `Processing → Cancelled`.

### 3. Supabase service-role backend repository with RLS lockout + in-memory demo fallback

**Chosen:** Two implementations of one store interface (`SupabaseStore`, `MemoryStore`) selected by `DEMO_MODE`/credentials. RLS is enabled on all 5 tables and `anon`/`authenticated` roles have all privileges revoked; only the Express backend uses the service-role key. When credentials are absent, `MemoryStore` seeds the exact 6 assessment orders so the app and all automated tests run locally without paid accounts.

**Alternatives rejected:**
- *Direct Supabase anon-key queries from React*: would risk exposing customer order details via public queries and violate the "no private data through public queries" requirement.
- *Hard-failing without Supabase*: would make local development and automated assessment testing impossible before credentials are supplied.

---

## One AI coding mistake and how it was detected

**Mistake:** During the Groq migration, `groqService.js` computed `hasGroq` once at module import from `process.env.GROQ_API_KEY`. When automated tests injected a mock Groq `fetch` to verify the server-side tool-calling loop, `requireGroq()` still threw `503 GROQ_NOT_CONFIGURED` and two new tests failed:

```
AssertionError [ERR_ASSERTION]: 503 !== 200
```

**Detection & fix:** The failing tests proved the guard used a stale module-load snapshot rather than the live key. `requireGroq()` now reads `process.env.GROQ_API_KEY || env.groqApiKey` at request time, so mocks can exercise the real tool loop and missing-key tests still assert an honest 503. All 19 backend tests pass afterwards.

*(Historical context: in the earlier Vapi prototype, an automated test using the real `tool-calls` webhook payload caught two defects — the webhook response shape and a missing auto-created call row. Vapi was later removed per user request.)*

---

## What could break first with 50 concurrent calls

1. **Groq rate limits / TTS latency:** 50 simultaneous turns share one Groq key across Whisper STT, LLM, and Orpheus TTS; long replies are split into multiple ≤200-char TTS requests. Fix: apply for higher Groq rate limits, keep prompts short (`Short` reply length default), and queue TTS chunks with clear load errors.
2. **Supabase connection / statement bottleneck:** `SupabaseStore.getAnalytics()` fetches up to 1,000 calls and handoffs on every dashboard refresh, and `reset()` deletes all tables. Under 50 concurrent calls plus dashboard polling, PostgreSQL connection limits (free tier: ~15 direct connections) would be the first DB bottleneck. Fix: Supavisor pooler URL, cached/incremental analytics, and rate-limited dashboard refreshes.
3. **In-memory store is process-local:** In `DEMO_MODE` (no Supabase), 50 concurrent calls hitting multiple Render instances or a server restart would lose state and diverge between instances. Fix: always use Supabase in production (`DEMO_MODE=false`).
4. **Write amplification on transcript persistence:** every final transcript line performs an INSERT; 50 calls × ~20 turns = 1,000 inserts in a short window, plus a PATCH per call end. Fix: batch transcript writes (queue + flush).
