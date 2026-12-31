import React from 'react';
import { getReadinessStats } from '../../shared/buildBrief.js';

// Shows topic coverage honestly — never called "quality" or "accuracy".
export default function ReadinessBar({
  points,
  projectType,
  detectedLanguage,
  mode,
  provider,
  checkedBy,
  notes,
}) {
  const { confirmedTopics, applicableTopics } = getReadinessStats(points);
  const percent =
    applicableTopics > 0
      ? Math.round((confirmedTopics / applicableTopics) * 100)
      : 0;

  const checkLabel =
    mode === 'basic'
      ? 'Basic mode (rules only)'
      : checkedBy === 'rules+groq'
        ? `Verified by rules + Groq (${provider || 'ai'})`
        : `Checked by rules only (${provider || 'ai'})`;

  return (
    <section className="card readiness-card" aria-label="Brief coverage">
      <div className="readiness-top">
        <div>
          <p className="readiness-title">
            <strong>
              {confirmedTopics} of {applicableTopics} topics confirmed
            </strong>{' '}
            <span className="muted-text">(topic coverage)</span>
          </p>
          <p className="readiness-meta">
            {projectType && <span>Project: {projectType}</span>}
            {detectedLanguage && <span>Language: {detectedLanguage}</span>}
            <span>{checkLabel}</span>
          </p>
        </div>

        <span className="readiness-percent" aria-hidden="true">
          {percent}%
        </span>
      </div>

      <div
        className="progress-track"
        role="progressbar"
        aria-valuenow={confirmedTopics}
        aria-valuemin={0}
        aria-valuemax={applicableTopics}
        aria-label={`${confirmedTopics} of ${applicableTopics} topics confirmed`}
      >
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>

      {Array.isArray(notes) && notes.length > 0 && (
        <ul className="readiness-notes">
          {notes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      )}
    </section>
  );
}