# ARIA — Engineering Decisions

## Target users

1. **Aura Skincare customers** — callers using a browser microphone who need order status, shipping/return/damaged-product policy answers, cancellation, or human escalation in English, Hindi, or Hinglish. They should never have to remember complex menu options, and their private order data must only be revealed after 4-digit phone verification.
2. **Support supervisors / managers** — monitor call volume, resolution rate, pending handoffs, recurring intents, language distribution, full transcripts, and the handoff queue from the dashboard.
3. **Support agents** — work the simulated handoff queue with verified order context and conversation summaries.
4. **System administrators** — tune Aria's voice/tone/speed/language/instructions and verify API & database configuration status.

---

## Three technical decisions and alternatives rejected

### 1. Vapi inline assistant config via `assistantOverrides` instead of a fixed dashboard-only assistant

**Chosen:** The browser sends `@vapi-ai/web` `start()` with a complete inline `CreateAssistantDTO` built from the saved `agent_settings` record (Deepgram Nova 3 `multi` STT, OpenAI LLM with the ARIA personality + policies, Vapi Voices V2, function tools, silence timeout, silence check-in hook). Settings are therefore reproducible from the database and version-controlled in `frontend/src/services/vapiConfig.js`.

**Alternatives rejected:**
- *Dashboard-only assistant with hardcoded prompt*: cannot reflect saved Control Panel settings without a manual dashboard edit per change.
- *Mid-call voice/speed mutation via `vapi.send()`*: checked the official SDK (`@vapi-ai/web@3.1.1` `VapiClientToServerMessage` supports only `add-message`, `control`, `say`, `end-call`) and [Live Call Control docs](https://docs.vapi.ai/calls/call-features.md), which explicitly state: *"There's no action to change the model, voice, or prompt mid-call."* The Control Panel therefore saves settings for the **next call** and says so explicitly in the UI.
- *TTS speed as a numeric provider parameter*: Vapi Voices V2 does not expose a direct `speed` multiplier in its voice config, so the 0.7x–1.3x slider is applied as a pacing instruction in the system prompt (and as `speechSynthesis.rate` for the browser voice preview), rather than claiming a provider-native speed control that does not exist.

### 2. Authoritative business rules in Express + Vapi server-side `tool-calls` webhook

**Chosen:** All identity verification and cancellation eligibility live in `backend/src/services/orderService.js`. Vapi Function tools point at `POST /api/vapi/tools`. The handler follows Vapi's documented contract: HTTP **200** with `{ results: [{ toolCallId, result: "<flat JSON string>" }] }`, even when a business rule rejects the action (the rejection is inside `result`, not an HTTP error).

**Alternatives rejected:**
- *Client-side function calling (`@vapi-ai/web` handling tool calls in browser)*: would expose order lookup/cancellation logic and database credentials to the browser; violates the security requirement.
- *Trusting an AI-generated `can_cancel` boolean*: rejected because the model can be prompt-injected or hallucinate. `cancel_order` re-checks verification and reads current `status` from PostgreSQL/MemoryStore before allowing `Processing → Cancelled`.

### 3. Supabase service-role backend repository with RLS lockout + in-memory demo fallback

**Chosen:** Two implementations of one store interface (`SupabaseStore`, `MemoryStore`) selected by `DEMO_MODE`/credentials. RLS is enabled on all 5 tables and `anon`/`authenticated` roles have all privileges revoked; only the Express backend uses the service-role key. When credentials are absent, `MemoryStore` seeds the exact 6 assessment orders so the app and all automated tests run locally without paid accounts.

**Alternatives rejected:**
- *Direct Supabase anon-key queries from React*: would risk exposing customer order details via public queries and violate the "no private data through public queries" requirement.
- *Hard-failing without Supabase*: would make local development and automated assessment testing impossible before credentials are supplied.

---

## One AI coding mistake and how it was detected

**Mistake:** My first implementation of the Vapi tool endpoint handled only a single generic payload shape (`{ functionCall }` / `{ name, arguments }`) and returned HTTP **409/201** on direct tool wrapper routes. When I wrote an automated test using the **actual Vapi `tool-calls` webhook payload** (`message.type === 'tool-calls'`, `message.toolCallList`, `toolCallId`), the test failed:

```
AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
assert.ok(call)   // expected call record auto-created for call-test-123
```

Two real defects surfaced at once:
1. The webhook shape required a dedicated `handleVapiToolCallsWebhook` returning `{ results }` with **flat-string** `result` values and always HTTP 200 (Vapi ignores non-200 responses completely).
2. Tool logging silently returned when no call row existed yet, so an early tool call before `call-start` persistence produced no call record.

**Detection & fix:** I read the official [Function tools](https://docs.vapi.ai/tools/custom-tools.md) docs, added `isVapiToolCallsWebhook` / `handleVapiToolCallsWebhook` in `backend/src/tools/vapiTools.js`, made `recordToolUse` auto-create the call row keyed by `vapi_call_id`, and added a regression test for the exact webhook contract. All 16 backend tests pass afterwards.

---

## What could break first with 50 concurrent calls

1. **Supabase connection / statement bottleneck:** The backend creates a fresh `@supabase/supabase-js` client singleton (good), but `SupabaseStore.getAnalytics()` fetches up to 1,000 calls and handoffs on every dashboard refresh and `reset()` deletes all tables. Under 50 concurrent calls plus active dashboard polling, PostgreSQL connection limits (free tier: ~15 direct connections) and analytics full scans would be the first bottleneck. Fix: pooled transaction connection (Supavisor pooler URL), incremental/materialized analytics or cached counters, and rate-limited dashboard refreshes.
2. **Vapi tool webhook latency / provider rate limits:** 50 simultaneous calls share Deepgram Nova 3 + OpenAI + Vapi Voice quotas; if the Express webhook exceeds Vapi's tool timeout (or CORS/secret check misconfigured), callers hear "no result returned". Fix: keep tool handlers stateless and fast (they are), add request timeouts, and request higher provider rate limits.
3. **In-memory store is process-local:** In `DEMO_MODE` (no Supabase), 50 concurrent calls hitting multiple Render instances or a server restart would lose state and diverge between instances. Fix: always use Supabase in production (`DEMO_MODE=false`).
4. **Write amplification on transcript persistence:** every final transcript line performs an INSERT; 50 calls × ~20 turns = 1,000 inserts in a short window, plus a PATCH per call end. Fix: batch transcript writes (queue + flush) or use Vapi's `end-of-call-report` webhook as the single persistence point.
