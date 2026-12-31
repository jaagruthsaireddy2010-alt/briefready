import React, { useState, useRef } from 'react';
import { rankQuestions } from '../../shared/rank.js';
import { buildQuestionsMessage } from '../../shared/buildBrief.js';

// Improvement 3: Blocker Ranking UI.
// Top 5 show under "Ask these now" with blocker tags; rest stay collapsed under "Can wait".
export default function QuestionList({
  points,
  projectType,
  questionOrder,
  selectedQuestionIds,
  onToggleSelect,
  onEditQuestion,
  onMoveQuestion,
  onNotify,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [manualCopyText, setManualCopyText] = useState('');
  const fallbackRef = useRef(null);

  const ranked = rankQuestions(points).all;
  const byId = new Map(ranked.map((item) => [item.id, item]));

  // Follow user's custom order if reordered, otherwise default code-ranked order.
  const ordered = [];
  const seen = new Set();
  for (const id of questionOrder) {
    if (byId.has(id) && !seen.has(id)) {
      ordered.push(byId.get(id));
      seen.add(id);
    }
  }
  for (const item of ranked) {
    if (!seen.has(item.id)) {
      ordered.push(item);
      seen.add(item.id);
    }
  }

  const askNow = ordered.slice(0, 5);
  const canWait = ordered.slice(5);
  const selectedQuestions = ordered.filter((q) =>
    selectedQuestionIds.includes(q.id)
  );
  const messagePreview = buildQuestionsMessage(selectedQuestions, projectType);

  async function handleCopyQuestions() {
    if (!messagePreview) return;
    setManualCopyText('');
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(messagePreview);
      onNotify(
        `Copied ${selectedQuestions.length} question${selectedQuestions.length === 1 ? '' : 's'} formatted for WhatsApp/email.`
      );
    } catch {
      setManualCopyText(messagePreview);
      setTimeout(() => {
        if (fallbackRef.current) {
          fallbackRef.current.focus();
          fallbackRef.current.select();
        }
      }, 0);
    }
  }

  function renderQuestionRow(item, globalIndex) {
    const isChecked = selectedQuestionIds.includes(item.id);
    const isEditing = editingId === item.id;

    return (
      <li key={item.id} className="question-row">
        <div className="question-row-main">
          <label className="question-checkbox-wrap">
            <input
              type="checkbox"
              checked={isChecked}
              aria-label={`Include question for ${item.topicLabel}`}
              onChange={() => onToggleSelect(item.id)}
            />
          </label>

          <div className="question-body">
            <div className="question-tags">
              <span className={`blocker-tag blocker-${item.blocks}`}>
                {item.blockerLabel}
              </span>
              <span className="topic-chip">{item.topicLabel}</span>
              {item.isConflict && (
                <span className="conflict-chip">Conflict</span>
              )}
            </div>

            {isEditing ? (
              <form
                className="inline-edit-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draftText.trim()) {
                    onEditQuestion(item.id, draftText);
                  }
                  setEditingId(null);
                }}
              >
                <input
                  type="text"
                  className="inline-input"
                  value={draftText}
                  aria-label="Edit client question"
                  onChange={(e) => setDraftText(e.target.value)}
                />
                <div className="inline-edit-actions">
                  <button type="submit" className="btn btn-primary btn-sm">
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <p className="question-text">{item.question}</p>
            )}
          </div>
        </div>

        <div className="question-controls">
          <button
            type="button"
            className="btn btn-secondary btn-sm icon-btn"
            aria-label={`Move "${item.topicLabel}" question up`}
            disabled={globalIndex === 0}
            onClick={() => onMoveQuestion(item.id, -1)}
          >
            &uarr;
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm icon-btn"
            aria-label={`Move "${item.topicLabel}" question down`}
            disabled={globalIndex === ordered.length - 1}
            onClick={() => onMoveQuestion(item.id, 1)}
          >
            &darr;
          </button>
          {!isEditing && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setEditingId(item.id);
                setDraftText(item.question);
              }}
            >
              Edit
            </button>
          )}
        </div>
      </li>
    );
  }

  if (ordered.length === 0) {
    return (
      <section className="card ready-card" aria-live="polite">
        <h2>Ready to start</h2>
        <p className="muted-text">
          There are no unclear or missing questions left. Every applicable topic
          is confirmed or marked not applicable.
        </p>
      </section>
    );
  }

  return (
    <section className="card" aria-labelledby="questions-heading">
      <div className="send-section-head">
        <div>
          <h2 id="questions-heading">Client Questions (Blocker-Ranked)</h2>
          <p className="muted-text">
            Ordered by code: scope blockers first, then deadline, then delivery.
            Top 5 are selected by default so you do not overwhelm the client.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={selectedQuestions.length === 0}
          onClick={handleCopyQuestions}
        >
          Copy questions ({selectedQuestions.length})
        </button>
      </div>

      {manualCopyText && (
        <div className="clipboard-fallback" role="region" aria-label="Manual copy box">
          <p className="small-label">
            Clipboard access was blocked. Press Ctrl+C (or Cmd+C) to copy:
          </p>
          <textarea
            ref={fallbackRef}
            className="inline-textarea"
            rows={6}
            readOnly
            value={manualCopyText}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setManualCopyText('')}
          >
            Close copy box
          </button>
        </div>
      )}

      <div className="question-group">
        <h3 className="group-heading">Ask these now ({askNow.length})</h3>
        <ol className="question-list">
          {askNow.map((item, idx) => renderQuestionRow(item, idx))}
        </ol>
      </div>

      {canWait.length > 0 && (
        <details className="can-wait-panel">
          <summary className="blocked-summary">
            Can wait ({canWait.length} lower-priority questions)
          </summary>
          <ol className="question-list" start={6}>
            {canWait.map((item, idx) => renderQuestionRow(item, idx + 5))}
          </ol>
        </details>
      )}

      {messagePreview && (
        <div className="message-preview-box">
          <h3 className="group-heading">WhatsApp / Email message preview</h3>
          <pre className="message-preview-text">{messagePreview}</pre>
        </div>
      )}
    </section>
  );
}