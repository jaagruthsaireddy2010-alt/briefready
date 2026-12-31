# 6-Slide Presentation Outline & 2-Minute Demo Script

## 6-Slide Presentation Outline

### Slide 1 — Title & Problem
- **Title:** BriefReady — Verified Project Briefs from Messy Client Requests
- **Hook:** *"Build a modern website for my bakery quickly. Need online ordering."*
- **Problem:** Freelancers guess missing pages, budget, content, and deadlines — or ask an AI chatbot that silently invents them.

### Slide 2 — Our Core Idea (Never Guess, Always Prove)
- Paste 1 messy message -> get 3 clear outputs: **Verified Points**, **Editable Brief & Checklist**, and **Prioritised Client Questions**.
- Golden rule: **No Confirmed point without an exact client quote** verified by code + a second AI company.

### Slide 3 — How Verification Works (V1–V6)
- Show the simple flow: `Browser -> /api/analyze -> Gemini -> Code Rules (V1–V5) -> Groq V6 Check -> Browser`.
- Highlight what makes it stronger than a basic AI wrapper: fixed 13-topic missing checklist, negation/hedging/vague-word downgrades, anti-injection data tags, and zero-Confirmed Basic mode fallback.

### Slide 4 — Our 3 Promised Improvements
1. **Proof Highlighting:** Click any point to highlight its exact phrase in the original message or reply (overlapping ranges supported, zero `dangerouslySetInnerHTML`).
2. **Reply Merge:** Paste the client's answer, preview Resolved / New / Conflict changes with safety checkboxes, apply, and Undo.
3. **Blocker Ranking:** Code ranks questions by `scope > deadline > delivery`, showing Top 5 under "Ask these now".

### Slide 5 — Reliability, Privacy & Responsible Design
- Dual free providers (Gemini + Groq) + Basic mode fallback + browser memory cache = $0 total cost and no blank screen.
- Contact redaction before sending, honest free-tier privacy notice, "Edited by you" / "Approved by you" badges, and full mobile + keyboard accessibility.

### Slide 6 — Testing, Results & Roadmap
- 26 offline Vitest unit tests passing + T1–T11 manual checks + real tester feedback.
- Live demo link + next steps (multi-language rules, PDF/DOCX brief upload, shareable client sign-off link).

---

## 2-Minute Live Demo Script

*(Open your live Vercel URL on Step 1 before the timer starts.)*

- **0:00 – 0:20 | Paste a vague request:**
  "Clients send messages like this all the time." Click **Try vague example** (`Build a modern website for my bakery quickly. Need online ordering.`). Point out the privacy notice and the **Remove contact details** button while **"Checking every quote..."** loads.
- **0:20 – 0:45 | Show labels & verification:**
  In Step 2 Review, point to the **Readiness bar** (`2 of 13 topics confirmed`, `Verified by rules + Groq`). Show that **bakery website** and **online ordering** are **✓ Confirmed**, while **"modern"** and **"quickly"** are **? Unclear**, and **budget / pages / content** are **! Missing** (created by code). Click **Why?** on `"modern"` to show the V3 rule note.
- **0:45 – 1:05 | Improvement 1 — Proof Highlighting:**
  Click the **Confirmed** card ("online ordering") and show its exact green highlight scrolling into view on the left. Then click the amber highlight `"quickly"` directly inside the Original request and watch the Timeline card jump into view on the right.
- **1:05 – 1:25 | Improvement 3 — Blocker-Ranked Questions:**
  Click **Continue to Send →**, open the **Questions** tab. Show **Ask these now (5)** ordered by code (**Blocks scope**, **Blocks deadline**) with the remaining questions tucked under **Can wait**. Click **Copy questions** and point to the polite WhatsApp/email preview.
- **1:25 – 1:45 | Improvement 2 — Reply Merge:**
  Scroll to **Got a reply?**, paste `Launch by 15 February. UPI only.`, and click **Check reply**. Show the **Preview reply changes** checkboxes (explain that conflicts and edits to user-modified points start unchecked). Click **Apply selected**, show the green merge summary and **Undo merge** button.
- **1:45 – 2:00 | Show the updated Brief & Wrap up:**
  Switch back to the **Brief** tab. Show that the deadline (`15 February`) and `UPI` are now updated in the brief, while unresolved topics still honestly say **"To be confirmed"**. Mention Download `.md`, Save as PDF, and `$0` cost.