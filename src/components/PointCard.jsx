import React, { useState } from 'react';
import { TOPIC_MAP } from '../../shared/topics.js';

// Status always uses icon + word + colour (never colour alone).
const STATUS_META = {
  confirmed: { icon: '✓', label: 'Confirmed', className: 'badge-confirmed' },
  unclear: { icon: '?', label: 'Unclear', className: 'badge-unclear' },
  missing: { icon: '!', label: 'Missing', className: 'badge-missing' },
  not_applicable: { icon: '–', label: 'Not applicable', className: 'badge-na' },
};

export default function PointCard({ point, isSelected, onSelect }) {
  const [showWhy, setShowWhy] = useState(false);
  const statusInfo = STATUS_META[point.status] || STATUS_META.unclear;
  const topicLabel = TOPIC_MAP[point.topic]?.label || point.topic;
  const hasEvidence = Array.isArray(point.evidence) && point.evidence.length > 0;
  const hasChecks = Array.isArray(point.checks) && point.checks.length > 0;
  const hasWhyDetails = Boolean(point.reason || hasChecks);

  function handleKeyDown(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      // Ignore keys pressed inside inner buttons
      if (e.target.closest('button')) return;
      e.preventDefault();
      onSelect(point.id);
    }
  }

  return (
    <article
      data-point-id={point.id}
      className={`point-card status-${point.status} ${isSelected ? 'point-selected' : ''}`}
      tabIndex={0}
      role="button"
      aria-pressed={isSelected}
      onClick={() => onSelect(point.id)}
      onKeyDown={handleKeyDown}
    >
      <div className="point-card-top">
        <span className={`status-badge ${statusInfo.className}`}>
          <span aria-hidden="true">{statusInfo.icon}</span>
          <span>{statusInfo.label}</span>
        </span>

        <span className="topic-chip">{topicLabel}</span>

        {point.edited && <span className="meta-chip">Edited by you</span>}
        {point.approvedByUser && (
          <span className="meta-chip">Approved by you</span>
        )}
        {hasEvidence && (
          <span className="proof-hint-chip">
            {isSelected ? 'Highlighted in text' : 'Show proof'}
          </span>
        )}
      </div>

      <p className="point-statement">{point.statement}</p>

      {hasEvidence && (
        <div className="point-quotes">
          {point.evidence.map((ev, index) => (
            <blockquote
              key={`${ev.source}-${ev.start}-${index}`}
              className="quote-box"
            >
              &ldquo;{ev.quote}&rdquo;
              {ev.source && ev.source !== 'request' && (
                <span className="quote-source-tag"> ({ev.source})</span>
              )}
            </blockquote>
          ))}
        </div>
      )}

      {(point.status === 'unclear' || point.status === 'missing') &&
        point.question && (
          <div className="point-question">
            <span className="point-question-label">Ask client:</span>{' '}
            {point.question}
          </div>
        )}

      {hasWhyDetails && (
        <div className="point-footer">
          <button
            type="button"
            className="why-toggle"
            aria-expanded={showWhy}
            onClick={(e) => {
              e.stopPropagation();
              setShowWhy((prev) => !prev);
            }}
          >
            {showWhy ? 'Hide why' : 'Why?'}
          </button>

          {showWhy && (
            <div className="why-panel" onClick={(e) => e.stopPropagation()}>
              {point.reason && (
                <p className="why-reason">
                  <strong>Reason:</strong> {point.reason}
                </p>
              )}
              {hasChecks && (
                <ul className="why-checks">
                  {point.checks.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}