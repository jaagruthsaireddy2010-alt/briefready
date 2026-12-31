import React from 'react';

const STEPS = [
  { num: 1, label: '1. Paste' },
  { num: 2, label: '2. Review' },
  { num: 3, label: '3. Send' },
];

export default function Header({ currentStep, hasResults, onStepChange }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            BR
          </span>
          <div>
            <h1 className="brand-title">BriefReady</h1>
            <p className="brand-subtitle">
              Turn messy project requests into verified briefs
            </p>
          </div>
        </div>

        <nav aria-label="Workflow steps" className="steps-bar">
          {STEPS.map((step) => {
            const isActive = currentStep === step.num;
            const isDisabled = step.num > 1 && !hasResults;

            return (
              <button
                key={step.num}
                type="button"
                className={`step-btn ${isActive ? 'step-active' : ''}`}
                disabled={isDisabled}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => onStepChange(step.num)}
              >
                {step.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}