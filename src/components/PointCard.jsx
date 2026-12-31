import React, { useState } from 'react';
import { TOPIC_MAP } from '../../shared/topics.js';

// Status always uses icon + word + colour (never colour alone).
const STATUS_META = {
  confirmed: { icon: '✓', label: 'Confirmed', className: 'badge-confirmed' },
  unclear: { icon: '?', label: 'Unclear', className: 'badge-unclear' },
  missing: { icon: '!', label: 'Missing', className: 'badge-missing' },
  not_applicable: { icon: '–', label: 'Not applicable', className: 'badge-na' },
};

export default function PointCard({
  point,
  isSelected,
  onSelect,
  onEdit,
  onApprove,
  onToggleNA,
  onDelete,
}) {
  const [showWhy, setShowWhy] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftStatement, setDraftStatement] = useState(point.statement);
  const [draftQuestion, setDraftQuestion] = useState(point.question || '');

  const baseStatus = STATUS_META[point.status] || STATUS_META.unclear;
  // W11: Never show user-edited, user-added, or user-approved points as client-confirmed.
  let badgeLabel = baseStatus.label;
  let badgeClass = baseStatus.className;
  if (point.status === 'confirmed') {
    if (point.origin === 'user') {
      badgeLabel = 'Added by you';
      badgeClass = 'badge-user';
    } else if (point.approvedByUser) {
      badgeLabel = 'Approved by you';
      badgeClass = 'badge-user';
    } else if (point.edited) {
      badgeLabel = 'Edited by you';
      badgeClass = 'badge-user';
    }
  }

  const topicLabel = TOPIC_MAP[point.topic]?.label || point.topic;
  const hasEvidence = Array.isArray(point.evidence) && point.evidence.length > 0;
  const hasChecks = Array.isArray(point.checks) && point.checks.length > 0;
  const hasWhyDetails = Boolean(point.reason || hasChecks);

  function handleKeyDown(e) {
    if (isEditing) return;
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target.closest('button, input, textarea')) return;
      e.preventDefault();
      onSelect(point.id);
    }
  }

  function startEdit(e) {
    e.stopPropagation();
    setDraftStatement(point.statement);
    setDraftQuestion(point.question || '');
    setIsEditing(true);
  }

  function saveEdit(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!draftStatement.trim()) return;
    onEdit(point.id, draftStatement, draftQuestion);
    setIsEditing(false);
  }

  return (
    <article
      data-point-id={point.id}
      className={`point-card status-${point.status} ${isSelected ? 'point-selected' : ''}`}
      tabIndex={0}
      role="button"
      aria-pressed={isSelected}
      onClick={() => {
        if (!isEditing) onSelect(point.id);
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="point-card-top">
        <span className={`status-badge ${badgeClass}`}>
          <span aria-hidden="true">{baseStatus.icon}</span>
          <span>{badgeLabel}</span>
        </span>

        <span className="topic-chip">{topicLabel}</span>

        {point.isConflict && <span className="conflict-chip">Conflict</span>}
        {point.justUpdated && <span className="updated-chip">Updated</span>}
        {point.edited && point.status !== 'confirmed' && (
          <span className="meta-chip">Edited by you</span>
        )}
        {hasEvidence && (
          <span className="proof-hint-chip">
            {isSelected ? 'Highlighted in text' : 'Show proof'}
          </span>
        )}
      </div>

      {isEditing ? (
        <form
          className="inline-edit-form"
          onSubmit={saveEdit}
          onClick={(e) => e.stopPropagation()}
        >
          <label className="small-label" htmlFor={`edit-stmt-${point.id}`}>
            Statement
          </label>
          <textarea
            id={`edit-stmt-${point.id}`}
            className="inline-textarea"
            rows={2}
            value={draftStatement}
            onChange={(e) => setDraftStatement(e.target.value)}
          />

          {(point.status === 'unclear' || point.status === 'missing') && (
            <>
              <label className="small-label" htmlFor={`edit-q-${point.id}`}>
                Question for client
              </label>
              <input
                id={`edit-q-${point.id}`}
                type="text"
                className="inline-input"
                value={draftQuestion}
                onChange={(e) => setDraftQuestion(e.target.value)}
              />
            </>
          )}

          <div className="inline-edit-actions">
            <button type="submit" className="btn btn-primary btn-sm">
              Save edit
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={(e) => {
                e.stopPropagation();
                setIsEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <p className="point-statement">{point.statement}</p>
      )}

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

      {!isEditing &&
        (point.status === 'unclear' || point.status === 'missing') &&
        point.question && (
          <div className="point-question">
            <span className="point-question-label">Ask client:</span>{' '}
            {point.question}
          </div>
        )}

      <div className="point-actions-bar" onClick={(e) => e.stopPropagation()}>
        {!isEditing && (
          <button type="button" className="action-link" onClick={startEdit}>
            Edit
          </button>
        )}

        {point.status === 'unclear' && (
          <button
            type="button"
            className="action-link action-approve"
            onClick={() => onApprove(point.id)}
          >
            Approve
          </button>
        )}

        <button
          type="button"
          className="action-link"
          onClick={() => onToggleNA(point.id)}
        >
          {point.status === 'not_applicable' ? 'Switch back on' : 'Mark N/A'}
        </button>

        <button
          type="button"
          className="action-link action-delete"
          onClick={() => onDelete(point.id)}
        >
          Delete
        </button>

        {hasWhyDetails && (
          <button
            type="button"
            className="action-link why-right"
            aria-expanded={showWhy}
            onClick={() => setShowWhy((prev) => !prev)}
          >
            {showWhy ? 'Hide why' : 'Why?'}
          </button>
        )}
      </div>

      {showWhy && hasWhyDetails && (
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
    </article>
  );
}