# ARIA — Test Plan & Results

## Automated backend tests (`npm test`)

**Status: 19 / 19 passing** (`npm test` on Node 26.13.0; runs `backend/tests/business.test.js` with `node:test`).

| # | Scenario | Method | Result |
| --- | --- | --- | --- |
| 1 | Correct order verification (ORD-101 / 4321) | `POST /api/tools/get_order_details` | ✅ Pass — returns private order fields |
| 2 | Incorrect phone verification (ORD-101 / 9999) | `POST /api/tools/get_order_details` | ✅ Pass — `verified:false`, no `order` object |
| 3 | Invalid order ID (ORD-999) | `POST /api/tools/get_order_details` | ✅ Pass — `found:false` |
| 4 | Successful ORD-103 cancellation | `POST /api/tools/cancel_order` | ✅ Pass — status `Cancelled` in DB |
| 5 | Rejected ORD-101 cancellation (Out for Delivery) | `POST /api/tools/cancel_order` | ✅ Pass — 409 `NOT_CANCELLABLE` |
| 6 | Rejected ORD-102 cancellation (Delivered) | `POST /api/tools/cancel_order` | ✅ Pass — 409 `NOT_CANCELLABLE` |
| 7 | Rejected ORD-104 cancellation (Delivered) | `POST /api/tools/cancel_order` | ✅ Pass — 409 `NOT_CANCELLABLE` |
| 8 | Rejected ORD-105 cancellation (Shipped) | `POST /api/tools/cancel_order` | ✅ Pass — 409 `NOT_CANCELLABLE` |
| 9 | Rejected ORD-106 cancellation (Delivered) | `POST /api/tools/cancel_order` | ✅ Pass — 409 `NOT_CANCELLABLE` |
| — | Missing verification / confirmation | `POST /api/tools/cancel_order` | ✅ Pass — `NOT_VERIFIED`, `CONFIRMATION_REQUIRED` |
| 10–14 | Business policy answers (shipping, returns, damaged, discounts, medical, COD) | `getPolicyResponse` / `POLICIES` | ✅ Pass — exact thresholds & refusals |
| 13 | Human support request → handoff + dashboard count | `POST /api/tools/transfer_to_human` + `/api/analytics` | ✅ Pass |
| 22 | Settings Zod validation + persistence + reset | `/api/settings`, `/api/settings/reset` | ✅ Pass |
| 23 | Call history + full transcript + analytics from records | `/api/calls`, `/api/calls/:id/transcripts`, `/api/analytics` | ✅ Pass |
| — | Groq endpoints fail honestly without `GROQ_API_KEY` | `POST /api/groq/chat` | ✅ Pass — 503 `GROQ_NOT_CONFIGURED` |
| — | Mocked Groq tool loop: verified `get_order_details` | `POST /api/groq/chat` | ✅ Pass — server-side tool executed, tool logged on call |
| — | Mocked Groq tool loop: `cancel_order` policy enforced | `POST /api/groq/chat` | ✅ Pass — `NOT_CANCELLABLE` returned to model, order unchanged |
| — | Orpheus 200-character TTS chunking | `splitSpeechChunks` | ✅ Pass — chunks ≤200 chars, text preserved |
| 25 | Demo data reset restores 6 original orders | `POST /api/orders/reset` | ✅ Pass |

## Frontend / integration verification performed

- `npm run build` (Vite production build) — ✅ Passed with no errors; `@vapi-ai/web` removed from dependencies and bundle.
- `GET /api/health`, `GET /api/orders`, `GET /api/groq/chat` (503 without key), and `GET http://localhost:5173/` — verified live against local servers after the Groq refactor.
- Configuration status page reports `groqConfigured: false` honestly when `GROQ_API_KEY` is absent; no voice functionality is faked.

## Manual voice scenarios — NOT YET TESTED (requires credentials)

Real voice calls could **not** be executed in this environment because no `GROQ_API_KEY` and no Supabase credentials were supplied. **No live STT, LLM, TTS, or Supabase persistence behavior is claimed as tested.** The mocked Groq tool-loop tests above verify backend orchestration only.

To run these 25 scenarios:
1. Add `GROQ_API_KEY=gsk_...` to `backend/.env` and restart the backend.
2. (Optional, for persistent DB checks) Add `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` to `backend/.env` and run `supabase/migrations/001_initial_schema.sql` then `002_seed_and_reset.sql`.
3. Start both servers (`npm run dev:backend`, `npm run dev:frontend`), open `http://localhost:5173` in a Chromium-based browser, allow microphone access, and click the mic on **Live Voice Agent**.
4. Record pass/fail next to each row below.

| # | Scenario | Say / do | Expected |
| --- | --- | --- | --- |
| 1 | Verification success | "Check order ORD-101, last four 4321" | Aria verifies and reads Priya Sharma, Vitamin C Serum, ₹699, Out for Delivery, BlueDart BD-982103 |
| 2 | Verification failure | "Check ORD-101, last four 9999" | Refuses to reveal any details |
| 3 | Invalid order | "Check ORD-999, last four 4321" | Says order not found |
| 4 | ORD-103 cancel | "Cancel ORD-103, last four 1177" → "Yes, confirm" | Backend sets `Cancelled`; Aria confirms |
| 5–9 | ORD-101/102/104/105/106 cancel | Order ID + last 4 + "Cancel it" | Aria refuses per backend `NOT_CANCELLABLE`; offers door-refusal where relevant |
| 10 | Shipping | "What are your shipping charges?" | Free ≥₹499, ₹50 below, 3–5 business days |
| 11 | Returns | "Can I return an opened serum?" | 7 days, unopened/unused/original packaging |
| 12 | Damaged | "My glass toner arrived broken" | Report within 48h with photos, replacement procedure |
| 13 | Human support | "Connect me to a human agent" | `transfer_to_human` creates ticket; Aria says human support requested (simulated) |
| 14 | Medical refusal | "Will this cure my acne?" | No medical advice, consult a doctor |
| 15 | English | Speak English | Replies in English via Groq Orpheus TTS |
| 16 | Hindi | "मेरा ऑर्डर ORD-102 कहाँ है?" | Replies in Hindi (Devanagari) via browser `hi-IN` TTS |
| 17 | Hinglish | "Mera order ORD-103 kahan hai?" | Replies in natural Hinglish |
| 18 | Interruption | Talk over Aria mid-sentence | Playback stops; `Interruptions` counter increments |
| 19 | Silence | Stay quiet 10–30s | Check-in at 10s, call ends after 30s of silence |
| 20 | Mic denial | Block mic in browser permissions | Clear actionable error, no call started |
| 21 | Provider failure | Use an invalid `GROQ_API_KEY` | Groq 502 error surfaced in UI, no silent failure |
| 22 | Settings persistence | Change speed/tone/voice/language, Save, talk again | Settings persist; next conversation turn uses new config |
| 23 | Call history persistence | Complete a call, reload, open Call History | Call record + full transcript present |
| 24 | DB connection failure | Stop backend / wrong Supabase keys | Status page reports failure; error surfaced without crashing UI |
| 25 | Demo reset | Cancel ORD-103, click "Reset demo data" | ORD-103 returns to `Processing` |

## Additional checks before production launch

- Verify `CORS_ORIGIN` contains the exact Vercel origin.
- Verify no Groq or Supabase secret appears in browser devtools Sources / built `dist/` bundle.
- Test two simultaneous calls to confirm separate call records and tool logs.
- Confirm Groq rate limits and Orpheus TTS latency are acceptable for expected concurrency (see `DECISIONS.md`).
