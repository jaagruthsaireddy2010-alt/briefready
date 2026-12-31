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

## Phase 3 — Paste Screen, Results View, Point Cards, Readiness Bar, and Error Handling
- Added browser API client (`src/api/client.js`) and `useReducer` state management (`src/state/reducer.js`).
- Built `Header`, `InputPanel` (with 3 examples, character counter, and contact redaction), `PrivacyNotice`, `ErrorBanner`, and `Toast`.
- Built `ReadinessBar` (topic coverage), `SourcePanel`, `PointCard` (icon + word + colour badges, quotes, and "Why?" verification notes), and `PointList` (filter chips and collapsed Blocked panel).
- Styled responsive desktop two-column and mobile tabbed Review layouts in `src/styles.css`.

## Phase 4 — Improvement 1: Proof Highlighting
- Added `buildHighlightSegments` in `shared/normalize.js` to split overlapping quote ranges cleanly without dropping characters, with unit tests in `tests/normalize.test.js`.
- Upgraded `SourcePanel` to render interactive `<mark>` highlights in pure React (never `dangerouslySetInnerHTML`) matching Confirmed/Unclear status colours, with support for client replies.
- Wired two-way selection and smooth scroll-into-view between `PointCard` and `SourcePanel` (including keyboard Enter/Space, auto-clearing filters when a hidden highlight is clicked, and mobile tab switching with a Back button).