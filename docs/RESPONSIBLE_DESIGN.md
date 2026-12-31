# Responsible Design

BriefReady is built to help freelancers and clients avoid misunderstandings safely and honestly.

## 1. Privacy
- **Honest free-tier disclosure:** The Paste screen clearly tells users that text is sent to Google's Gemini API and parts of it to Groq for verification, and that Google may use free-tier inputs to improve its products.
- **Contact redaction before sending:** The **Remove contact details** button strips email addresses and phone numbers right inside the browser before any network request is made, so users see the exact cleaned text before clicking Analyse.
- **No server logging of client text:** `api/analyze.js`, `server/gemini.js`, and `server/groq.js` never log pasted client messages or API keys.
- **No accounts & opt-in local drafts:** Nothing is stored in a database. Saving a draft to the device (`localStorage`) is **OFF by default** and includes a one-click **Clear** button.

## 2. Security
- **Keys stay on the server:** API keys are stored only in server environment variables without a `VITE_` prefix, so they never enter browser code or Git history.
- **Prompt-injection defence:** Client messages are placed inside `<request>` and `<reply>` data tags (with closing tags sanitised), AI output is validated with Zod schemas, and every claim must pass code verification (V1–V5).
- **XSS protection:** Proof Highlighting renders plain React `<span>` and `<mark>` elements and never uses `dangerouslySetInnerHTML`.
- **Quota safety:** Input length limits (6,000 chars), double-click locks, memory caching, and best-effort IP rate limiting prevent accidental quota burn.

## 3. Accessibility
- **Never colour alone:** Every status badge always shows an icon, a clear word, and a colour (`✓ Confirmed`, `? Unclear`, `! Missing`).
- **Keyboard friendly:** Skip-to-content link, visible focus rings, `Enter`/`Space` support on cards and highlighted phrases, and semantic labels on all inputs.
- **Screen-reader updates:** `aria-live="polite"` on results, character counters, and toasts; `role="alert"` on errors.
- **Readable & responsive:** 16px minimum body font, 44px minimum touch targets, WCAG AA contrast, `prefers-reduced-motion` support, and clean layout down to 360px wide.

## 4. Human Oversight & Honesty
- **Verification only downgrades:** Code and V6 can move claims from Confirmed to Unclear (or block unsupported claims), never the reverse.
- **Clear ownership labels:** User edits (`Edited by you`), manual approvals (`Approved by you`), and manual additions (`Added by you`) are always labelled honestly in both the cards and the exported brief so they are never confused with client-confirmed facts.
- **Safe reply merging:** Conflicts and changes to user-edited points start unchecked in the preview, and Undo is always available.
- **Honest coverage metric:** The top bar is called **topic coverage** (`X of Y topics confirmed`), not "quality" or "accuracy", and fallback modes (`Basic mode`, `Checked by rules only`) are shown openly.