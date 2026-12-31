import React, { useState, useEffect } from 'react';
import { TOPIC_MAP } from '../../shared/topics.js';

const TYPE_META = {
  resolve: { label: 'Resolved', className: 'change-badge-resolve' },
  add: { label: 'New', className: 'change-badge-add' },
  conflict: { label: 'Conflict', className: 'change-badge-conflict' },
};

// Shows proposed changes from a client reply with checkboxes before applying (fixes W6).
// Conflicts and changes to user-edited points ALWAYS start unchecked.
export default function ChangePreview({
  replyText,
  changes,
  onApply,
  onCancel,
}) {
  const [checkedIds, setCheckedIds] = useState([]);

  useEffect(() => {
    const initialChecked = (changes || [])
      .filter((c) => c.type !== 'conflict' && !c.targetWasEditedByUser)
      .map((c) => c.changeId);
    setCheckedIds(initialChecked);
  }, [changes]);

  function toggleChange(changeId) {
    setCheckedIds((prev) =>
      prev.includes(changeId)
        ? prev.filter((id) => id !== changeId)
        : [...prev, changeId]
    );
  }

  function handleApplyClick() {
    const chosen = changes.filter((c) => checkedIds.includes(c.changeId));
    onApply(chosen);
  }

  return (
    <div
      className="change-preview-box"
      role="region"
      aria-labelledby="change-preview-heading"
    >
      <div className="send-section-head">
        <div>
          <h3 id="change-preview-heading">Preview reply changes</h3>
          <p className="muted-text small-note">
            Review every change before updating your brief. Conflicts and
            changes to points you edited start unchecked for safety.
          </p>
        </div>
      </div>

      <p className="reply-snippet-label">
        <strong>Client reply checked:</strong> &ldquo;{replyText}&rdquo;
      </p>

      <ul className="change-list">
        {changes.map((change) => {
          const isChecked = checkedIds.includes(change.changeId);
          const meta = TYPE_META[change.type] || TYPE_META.add;
          const topicLabel =
            TOPIC_MAP[change.newPoint?.topic]?.label || change.newPoint?.topic;
          const newQuotes = Array.isArray(change.evidence)
            ? change.evidence.map((e) => e.quote)
            : [];

          return (
            <li
              key={change.changeId}
              className={`change-item change-type-${change.type}`}
            >
              <label className="change-row-header">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleChange(change.changeId)}
                />
                <span className={`change-badge ${meta.className}`}>
                  {meta.label}
                </span>
                <span className="topic-chip">{topicLabel}</span>
                {change.targetWasEditedByUser && (
                  <span className="conflict-chip">
                    You edited this point (starts unchecked)
                  </span>
                )}
              </label>

              <div className="change-body">
                {change.type === 'conflict' ? (
                  <div className="conflict-compare">
                    <div className="conflict-col">
                      <span className="conflict-col-title">Previous</span>
                      <p className="change-stmt">{change.oldStatement}</p>
                      {Array.isArray(change.oldQuotes) &&
                        change.oldQuotes.length > 0 && (
                          <blockquote className="quote-box">
                            &ldquo;{change.oldQuotes.join(' / ')}&rdquo;
                          </blockquote>
                        )}
                    </div>

                    <div className="conflict-col">
                      <span className="conflict-col-title">New reply</span>
                      <p className="change-stmt">{change.newPoint.statement}</p>
                      {newQuotes.length > 0 && (
                        <blockquote className="quote-box">
                          &ldquo;{newQuotes.join(' / ')}&rdquo;
                        </blockquote>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {change.oldStatement && (
                      <p className="muted-text small-note">
                        Was: {change.oldStatement}
                      </p>
                    )}
                    <p className="change-stmt">
                      <strong>New ({change.newPoint.status}):</strong>{' '}
                      {change.newPoint.statement}
                    </p>
                    {newQuotes.length > 0 && (
                      <blockquote className="quote-box">
                        &ldquo;{newQuotes.join(' / ')}&rdquo;
                      </blockquote>
                    )}
                  </>
                )}

                {change.newPoint.reason && (
                  <p className="muted-text small-note">
                    {change.newPoint.reason}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="inline-edit-actions">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={checkedIds.length === 0}
          onClick={handleApplyClick}
        >
          Apply selected ({checkedIds.length})
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}