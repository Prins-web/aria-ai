# ARIA — Test Plan & Results

## Automated backend tests (`npm test`)

**Status: 16 / 16 passing** (verified with `cd backend && npm test` on Node 26.13.0).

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
| 10 | Shipping policy (₹499 free, <₹499 ₹50, 3–5 days) | `getPolicyResponse` / `POLICIES` | ✅ Pass |
| 11 | Returns policy (7 days, unopened, packaging) | `getPolicyResponse` | ✅ Pass |
| 12 | Damaged product (48h, photos, replacement) | `getPolicyResponse` | ✅ Pass |
| 13 | Human support request → handoff + dashboard count | `POST /api/tools/transfer_to_human` + `/api/analytics` | ✅ Pass |
| 14 | Medical advice refusal / manager-only discounts / COD cap | `getPolicyResponse` / `POLICIES.cod.rule` | ✅ Pass |
| 22 | Settings Zod validation + persistence + reset | `/api/settings`, `/api/settings/reset` | ✅ Pass |
| 23 | Call history + full transcript + analytics from records | `/api/calls`, `/api/calls/:id/transcripts`, `/api/analytics` | ✅ Pass |
| — | Real Vapi `tool-calls` webhook contract | `POST /api/vapi/tools` | ✅ Pass — HTTP 200 `{ results }`, flat strings, auto-created call |
| 25 | Demo data reset restores 6 original orders | `POST /api/orders/reset` | ✅ Pass |

## Frontend / integration verification performed

- `npm run build` (Vite production build) — ✅ Passed with no errors.
- Both servers started locally (`npm run dev:backend`, `npm run dev:frontend`); `GET /api/health`, `GET /api/analytics`, and `GET /` through the Vite proxy — ✅ HTTP 200 with expected JSON.
- Configuration status page shows demo mode and missing Vapi key honestly — ✅ Verified via `/api/health`.

## Manual voice scenarios — NOT YET TESTED (requires credentials)

Real voice calls could **not** be executed in this environment because no `VITE_VAPI_PUBLIC_KEY`, no public HTTPS tunnel/Render URL for tool calls, and no Supabase credentials were available. No voice behavior is claimed as tested.

Once credentials are configured, run these manual voice tests and record results here:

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
| 15 | English | Speak English | Replies in English |
| 16 | Hindi | "मेरा ऑर्डर ORD-102 कहाँ है?" | Replies in Hindi (Devanagari) |
| 17 | Hinglish | "Mera order ORD-103 kahan hai?" | Replies in natural Hinglish |
| 18 | Interruption | Talk over Aria mid-sentence | Aria stops; `Interruptions` counter increments |
| 19 | Silence | Stay quiet 10–30s | Check-in at 10s, `silenceTimeoutSeconds: 30` ends call, call marked `incomplete` |
| 20 | Mic denial | Block mic in browser permissions | Clear actionable error, no call started |
| 21 | Provider failure | Use invalid `VITE_VAPI_PUBLIC_KEY` | `call-start-failed` error surfaced in UI, no silent failure |
| 22 | Settings persistence | Change speed/tone/voice/language, Save, reload | Settings persist; next call uses new config |
| 23 | Call history persistence | Complete a call, reload, open Call History | Call record + full transcript present |
| 24 | DB connection failure | Stop backend / wrong Supabase keys | Status page reports failure; error surfaced without crashing UI |
| 25 | Demo reset | Cancel ORD-103, click "Reset demo data" | ORD-103 returns to `Processing` |

## Additional checks before production launch

- Verify `VAPI_WEBHOOK_SECRET` matches the secret configured on the Vapi tool/server URL.
- Verify CORS allowlist contains the exact Vercel origin.
- Test two simultaneous calls to confirm separate call records and tool logs.
- Confirm no audio recordings are enabled in Vapi artifact plan.
