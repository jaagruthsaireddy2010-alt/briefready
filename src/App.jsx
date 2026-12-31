import React from 'react';

export default function App() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">BR</span>
            <div>
              <h1 className="brand-title">BriefReady</h1>
              <p className="brand-subtitle">Turn messy requests into verified briefs</p>
            </div>
          </div>

          <nav aria-label="Workflow steps" className="steps-bar">
            <span className="step step-active">1. Paste</span>
            <span className="step">2. Review</span>
            <span className="step">3. Send</span>
          </nav>
        </div>
      </header>

      <main className="container main-content">
        <section className="card">
          <h2>Setup check: BriefReady is running</h2>
          <p className="muted-text">
            Phase 0 is live. In the next phases we will add verification rules, AI
            extraction, proof highlighting, reply merge, and blocker-ranked questions.
          </p>
        </section>
      </main>
    </div>
  );
}