# BriefReady Architecture

## System Flow Diagram

```text
+-------------------------------------------------------------------+
|                        BROWSER (React + Vite)                     |
|  1. Paste -> Contact Redaction -> Memory Cache Check              |
|  2. Review -> SourcePanel (Proof Highlights) + PointList (Edits)  |
|  3. Send   -> BriefEditor + Checklist + QuestionList + ReplyPanel |
+---------------------------------+---------------------------------+
                                  | POST /api/analyze (JSON)
                                  v
+-------------------------------------------------------------------+
|               VERCEL SERVERLESS FUNCTION (api/analyze.js)         |
|  - Method check (POST only)                                       |
|  - Best-effort IP rate limit (10 req/min, server/rateLimit.js)    |
|  - Input validation (empty, emoji-only, <15 chars, >6000 chars)   |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                  AI ORCHESTRATOR (server/ai.js)                   |
|  1. Check keys -> if BOTH missing: 500 CONFIG_ERROR               |
|  2. Primary: Google Gemini (gemini-3.5-flash-lite)                |
|     - Strict JSON schema + Zod check                              |
|     - Retry once ONLY on bad JSON or 5xx (never on 429/timeout)   |
|  3. Backup: Groq (openai/gpt-oss-120b) if Gemini fails            |
|  4. Fallback: Basic mode (shared/basicMode.js, 0 Confirmed)       |
|     if both configured AI providers fail in analyze mode          |
+---------------------------------+---------------------------------+
                                  | Raw AI JSON
                                  v
+-------------------------------------------------------------------+
|              CODE VERIFICATION PIPELINE (shared/verify.js)        |
|  - V1: Exact quote lookup via normalized index map (reject if 0)  |
|  - V2: Numbers & dates check (1..12 == one..twelve)               |
|  - V3: Vague words & "like <brand>" check                         |
|  - V4: Negation check (unless kind === "exclusion")               |
|  - V5: Hedging check ("maybe", "later", "probably", etc.)         |
|  - Fixed 13-topic checklist: CODE creates Missing / N/A cards     |
+---------------------------------+---------------------------------+
                                  | Still-Confirmed points only
                                  v
+-------------------------------------------------------------------+
|          V6 SECOND-OPINION CHECK (Groq, different company)        |
|  - Runs in ONE batched call ONLY when Gemini did extraction       |
|  - Can ONLY downgrade Confirmed -> Unclear (never upgrades)       |
|  - If Groq fails/quota reached: keep points, label "rules only"   |
+---------------------------------+---------------------------------+
                                  | Verified JSON (points + offsets)
                                  v
+-------------------------------------------------------------------+
|                   BROWSER (Code-Only Outputs)                     |
|  - shared/normalize.js -> non-overlapping highlight segments      |
|  - shared/rank.js      -> deterministic blocker ranking           |
|  - shared/buildBrief.js-> brief, checklist, WhatsApp message      |
+-------------------------------------------------------------------+
```

## Why Each Key Decision Was Made

1. **One serverless function (`/api/analyze`) for both `analyze` and `reply`:**
   Keeps deployment simple on Vercel's free Hobby plan, shares the same rate limiter and validation code, and keeps all API keys strictly on the server.
2. **Same handler locally via Vite middleware (`vite.config.js`):**
   Vite alone does not run `/api` files. Adding a tiny dev middleware runs the exact same `api/analyze.js` locally while keeping `.env` server-side only (no `VITE_` prefix).
3. **One unified JSON schema + Zod (`server/schemas.js`):**
   Groq strict mode requires every key in `required` and `additionalProperties: false`, while Gemini dislikes nullable union types. Using plain strings (`""` for empty) lets one schema work on both providers, and Zod checks every response before our app trusts it.
4. **Code verification pipeline (V1–V5) + independent second provider (V6):**
   An AI checking its own output repeats its own mistakes (W15), and a quote can exist without supporting a claim (W1). Running deterministic code checks first and asking a *different* company's model (Groq) to verify Gemini's confirmed points catches hallucinations cheaply in one batched call.
5. **Fixed 13-topic list and code-based blocker ranking (`shared/topics.js`, `shared/rank.js`):**
   Asking an AI "what is missing?" or "rank these questions" produces inconsistent answers every run (W2, W5). Code decides missing topics and computes exact ranking scores (`scope=3, deadline=2, delivery=1, none=0`) consistently every time.
6. **Code-built Brief and Checklist (`shared/buildBrief.js`):**
   No extra AI call is needed, edits update the brief instantly, and unresolved items are guaranteed to read `"To be confirmed"`.
7. **Plain JavaScript, React `useReducer`, and Plain CSS:**
   Small readable files, zero UI-framework bloat, fast builds, easy Undo history snapshots, and full accessibility control.
8. **Best-effort rate limiting (`server/rateLimit.js`) and browser memory cache (`src/api/client.js`):**
   Protects free-tier quotas from accidental spam and repeat clicks. Note: serverless instance memory is not shared across instances or cold starts, so rate limiting is best-effort and honest about that limit.