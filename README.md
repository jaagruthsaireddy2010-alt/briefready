# BriefReady

Turn messy client messages into verified, editable project briefs — without guessing or making up scope.

**Live Demo:** `https://YOUR-VERCEL-LINK.vercel.app` *(replace with your live Vercel URL)*

## The Problem
Freelancers and small teams often get vague project requests over WhatsApp, chat, or email — like *"Build a modern website for my bakery quickly. Need online ordering."* Crucial details (pages, budget, deadline, content owner, definition of done) are missing or unclear. Guessing these details leads to scope creep and unhappy clients.

## Who It Is For
- Freelancers (web, design, app, and automation builders)
- Small agencies and student project teams
- Anyone who needs to turn a raw client message into an agreed scope before starting work

## Key Features & Three Promised Improvements
1. **Proof Highlighting:** Click or press Enter on any extracted point to highlight and scroll to the client's exact phrase in the original message (or client reply). Click any highlight to jump back to its point card.
2. **Reply Merge with Preview & Undo:** Paste a client's follow-up reply to resolve missing/unclear points, add new items, or flag contradictions side by side. Conflicts and edits to user-modified points start unchecked, and full Undo restores the previous state.
3. **Code-Based Blocker Ranking:** Code (never AI mood) ranks client questions by what they block (`scope` > `deadline` > `delivery` > `none`), showing the top 5 under **Ask these now** and collapsing the rest under **Can wait**.
4. **Verification Pipeline (V1–V6):** Every AI claim is checked against exact quotes, numbers/dates, vague words, negations, hedging, and an independent second-opinion check from a different AI provider (Groq). Verification can only downgrade or reject — never upgrade to Confirmed.
5. **Editable Brief, Checklist, & Export:** Built purely in code from confirmed details only. Everything else reads `"To be confirmed"`. Copy brief, copy WhatsApp/email questions, download `.md`, or Save as PDF via print stylesheet.
6. **Reliability Backups:** Primary Gemini -> Backup Groq -> Labelled rule-based Basic mode (which never marks anything Confirmed), plus browser memory caching and best-effort IP rate limiting.

## Screenshots
> Add screenshots here after taking them on desktop and mobile:
> - `docs/screenshots/paste.png` — Step 1: Paste screen with examples and contact redaction
> - `docs/screenshots/review.png` — Step 2: Two-column Review screen with Proof Highlighting
> - `docs/screenshots/send.png` — Step 3: Brief, Blocker-Ranked Questions, and Reply Merge preview

## Tech Stack & Libraries Used
- **Frontend:** `react`, `react-dom` (plain JavaScript, `useReducer`, plain CSS with CSS variables)
- **Build & Dev Tool:** `vite`, `@vitejs/plugin-react`
- **Backend:** Vercel Serverless Function (`/api/analyze`)
- **AI Providers (server-side only):**
  - `@google/genai` — Google Gemini (`gemini-3.5-flash-lite`) for primary extraction
  - `groq-sdk` — Groq (`openai/gpt-oss-120b`) for V6 second-opinion verification and backup extraction
- **Validation & Testing:** `zod`, `vitest`

## Local Setup

1. Install **Node.js 22 or newer** (`node -v`).
2. Clone the repository and enter the folder:
   ```bat
   git clone [https://github.com/YOUR_USERNAME/briefready.git](https://github.com/YOUR_USERNAME/briefready.git)
   cd briefready
   ```
3. Install dependencies:
   ```bat
   npm install
   ```
4. Copy `.env.example` to `.env` and add your free API keys (no card required):
   - `GEMINI_API_KEY` — free key from Google AI Studio (`aistudio.google.com`, do not enable billing)
   - `GROQ_API_KEY` — free key from Groq (`console.groq.com`)
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `GROQ_MODEL=openai/gpt-oss-120b`

## Commands
- `npm run dev` — Starts Vite frontend + local `/api/analyze` middleware at `http://localhost:5173`
- `npm test` — Runs all offline Vitest unit tests (no API keys needed)
- `npm run build` — Builds production bundle into `dist/`
- `npm run preview` — Previews the built `dist/` bundle locally

## Deploying to Vercel (Free Hobby Plan)
1. Push this repo to GitHub (`.env` and `node_modules/` are ignored by `.gitignore`).
2. Import the repo into Vercel on the free **Hobby** plan.
3. Add the 4 environment variables (`GEMINI_API_KEY`, `GROQ_API_KEY`, `GEMINI_MODEL`, `GROQ_MODEL`) in Vercel Project Settings -> Environment Variables.
4. Deploy. Every push to `main` redeploys automatically.

## AI Tools, Templates & Code Disclosure
- **AI tools used during planning and coding:** Gemini and Claude were used for planning, architecture review, and writing/debugging code. All code was assembled, tested, and verified locally and on Vercel by the builder.
- **AI models used inside the app:** Google Gemini (`gemini-3.5-flash-lite`) and Groq (`openai/gpt-oss-120b`), both called only from the server.
- **Templates and boilerplate reused:** Standard React + Vite project setup (`index.html`, `src/main.jsx`, `vite.config.js` React plugin). All verification logic, normaliser, ranking, brief builder, API handler, Vite local API middleware, and UI components were built specifically for BriefReady during the official build window.

## Honest Limitations
- Word-list rules in V2–V5 and Basic mode are mainly English (mixed-language quotes work through AI + V1 exact quote matching, while V6 checks meaning).
- Even a real quote can still be misread by an AI; human review and the "Why?" inspection panel remain necessary.
- Rate limiting (`server/rateLimit.js`) uses per-instance serverless memory, so it is best-effort rather than globally shared across regions.
- No user accounts, cloud database, or multi-project history (optional local-only draft saving is OFF by default).

## Roadmap
- Add multi-language word lists (Hindi/Hinglish/Spanish) for V3–V5 rules and Basic mode.
- Add client-side PDF/DOCX file upload to extract text from attached RFPs before verification.
- Add shareable read-only confirmation links where clients can tick off answers directly.
- Add persistent team templates for common freelance niches (websites, mobile apps, branding).

## My Contribution
- Defined the problem fixes (W1–W15) and three core improvements, set up GitHub and Vercel deployments, managed environment keys safely, ran all unit tests and live API/UI checks (T1–T11), collected real user feedback, and verified every phase end to end on desktop and mobile.

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Plain-English Code & Judge Q&A Guide](docs/EXPLAIN.md)
- [Manual & Automated Testing Checklist](docs/TESTING.md)
- [User Feedback Log](docs/USER_FEEDBACK.md)
- [Responsible Design](docs/RESPONSIBLE_DESIGN.md)
- [6-Slide Outline & 2-Minute Demo Script](docs/DEMO_AND_SLIDES.md)
- [Changelog](docs/CHANGELOG.md)