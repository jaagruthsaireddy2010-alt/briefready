# Changelog

## Phase 0 — Project Setup and First Deploy
- Created plain JavaScript React + Vite project and planned folder structure.
- Added `.gitignore` and `.env.example` before the first commit to keep API keys out of git.
- Built the starter BriefReady shell with the design colour tokens.
- Deployed initial build to Vercel Hobby and configured server-side environment variables.

## Phase 1 — Core Logic, Verification Pipeline, Ranking, and Brief Builder
- Added fixed 13-topic checklist (`shared/topics.js`) so missing topics are checked consistently by code.
- Added unified JSON schemas and Zod validators (`server/schemas.js`) compatible with both Gemini and Groq strict mode.
- Built text normaliser with original index maps (`shared/normalize.js`) for exact quote highlighting.
- Built verification pipeline (`shared/verify.js`) covering V1 (quote check), V2 (numbers/dates), V3 (vague words), V4 (negation), V5 (hedging), and V6 (second-opinion downgrade helper).
- Built code-based blocker ranking (`shared/rank.js`) and brief/checklist/question generators (`shared/buildBrief.js`).
- Added offline Vitest unit tests covering normalising, V1–V6 rules, ranking, and brief generation.

## Phase 2 — AI Providers, Verification Endpoint, and Local API Middleware
- Added strict anti-injection prompts (`server/prompts.js`), Google Gemini caller (`server/gemini.js`), and Groq caller (`server/groq.js`).
- Built provider fallback and V6 second-opinion verification in `server/ai.js`.
- Created the single `/api/analyze` serverless function (`api/analyze.js`) supporting `analyze` and `reply` modes with input validation and friendly error codes.
- Added local Vite `/api/analyze` middleware in `vite.config.js` so local dev runs the exact same handler and keeps API keys server-side only.
- Added `vercel.json` with a 60-second function duration limit.
- Refined `VERIFY_SYSTEM_PROMPT` after live testing so clear client request phrasing ("Need online ordering") passes V6 cleanly while negations and hedging stay blocked.

## Phase 3 — Paste Screen, Results View, Point Cards, Readiness Bar, and Error Handling
- Added browser API client (`src/api/client.js`) and `useReducer` state management (`src/state/reducer.js`).
- Built `Header`, `InputPanel` (with 3 examples, character counter, and contact redaction), `PrivacyNotice`, `ErrorBanner`, and `Toast`.
- Built `ReadinessBar` (topic coverage), `SourcePanel`, `PointCard` (icon + word + colour badges, quotes, and "Why?" verification notes), and `PointList` (filter chips and collapsed Blocked panel).
- Styled responsive desktop two-column and mobile tabbed Review layouts in `src/styles.css`.

## Phase 4 — Improvement 1: Proof Highlighting
- Added `buildHighlightSegments` in `shared/normalize.js` to split overlapping quote ranges cleanly without dropping characters, with unit tests in `tests/normalize.test.js`.
- Upgraded `SourcePanel` to render interactive `<mark>` highlights in pure React (never `dangerouslySetInnerHTML`) matching Confirmed/Unclear status colours, with support for client replies.
- Wired two-way selection and smooth scroll-into-view between `PointCard` and `SourcePanel`.

## Phases 5 & 6 — Editing, Brief & Checklist, Export, and Improvement 3 (Blocker Ranking UI)
- Added full point editing in `PointCard` and `PointList`: inline statement/question edit (marked "Edited by you", never client-confirmed), Approve ("Approved by you"), Mark N/A / Switch back on, Delete, Add my own point, and Undo history.
- Built Step 3 Send view with `BriefEditor` (editable code-generated brief, Copy brief with manual clipboard fallback, Download `.md`, and Save as PDF print stylesheet) and `Checklist` (confirmed deliverables/features only).
- Built `QuestionList` (Improvement 3): code-ranked Top 5 under "Ask these now" with blocker tags, collapsed "Can wait", checkboxes, inline edit, up/down reorder, polite WhatsApp/email preview, and "Ready to start" empty state.

## Phases 7, 8 & 9 — Improvement 2 (Reply Merge), Reliability, Edge Cases, and Mobile Polish
- Built `shared/basicMode.js` (rule-based backup that never marks any point Confirmed), `server/rateLimit.js` (10 req/min/IP best-effort limiter), and browser in-memory result cache (`src/api/client.js`).
- Built `ReplyPanel` and `ChangePreview` (Improvement 2): previews Resolved, New, and side-by-side Conflicts with checkboxes (conflicts and changes to user-edited points start unchecked), marks merged cards "Updated", highlights reply quotes in `SourcePanel`, and supports full Undo.
- Added optional "Save draft on this device" switch (OFF by default, wrapped in `try/catch`, with Clear button).
- Added edge-case guards: emoji-only input rejection, double-click lock, edit-discard confirmation before re-analysing, offline warning banner, skip-to-content link, and 360px mobile overflow polish.

## Phase 10 — Documentation, Demo Script, and Final Release
- Completed `README.md` with setup, commands, AI/template disclosures, libraries, limitations, and roadmap.
- Added `docs/ARCHITECTURE.md`, `docs/EXPLAIN.md` (1-line file map + 20 judge Q&As), `docs/TESTING.md` (T1–T11 manual sheet), `docs/USER_FEEDBACK.md` (5-tester form), `docs/RESPONSIBLE_DESIGN.md`, and `docs/DEMO_AND_SLIDES.md` (6-slide outline + 2-minute demo script).
- Ran final security check confirming `.env` and API keys are absent from Git history and browser bundle.