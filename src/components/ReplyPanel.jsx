import React, { useState } from 'react';
import ChangePreview from './ChangePreview.jsx';

const MAX_REPLY_CHARS = 6000;

// Improvement 2: "Got a reply?" box to merge client answers into the brief safely.
export default function ReplyPanel({
  replyLoading,
  replyError,
  pendingReply,
  lastMergeSummary,
  canUndo,
  onAnalyzeReply,
  onApplyReply,
  onCancelPreview,
  onUndo,
  onGoToReview,
}) {
  const [replyText, setReplyText] = useState('');
  const charCount = replyText.length;
  const isTooLong = charCount > MAX_REPLY_CHARS;
  const isEmpty = replyText.trim().length === 0;

  function handleSubmit(e) {
    e.preventDefault();
    if (replyLoading || isEmpty || isTooLong) return;
    onAnalyzeReply(replyText);
  }

  function handleApply(selectedChanges) {
    onApplyReply(selectedChanges);
    setReplyText('');
  }

  return (
    <section className="card reply-panel no-print" aria-labelledby="reply-heading">
      <div className="send-section-head">
        <div>
          <h2 id="reply-heading">Got a reply?</h2>
          <p className="muted-text">
            Paste the client&apos;s answer here. BriefReady verifies every quote
            from the reply and shows a preview before changing your brief.
          </p>
        </div>
      </div>

      {lastMergeSummary && (
        <div className="merge-summary-banner" role="status" aria-live="polite">
          <div>
            <strong>Reply merged:</strong> {lastMergeSummary}
          </div>
          <div className="inline-edit-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onGoToReview}
            >
              View updated cards
            </button>
            {canUndo && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onUndo}
              >
                Undo merge
              </button>
            )}
          </div>
        </div>
      )}

      {replyError && (
        <div className="error-banner" role="alert">
          <div className="error-banner-text">
            <strong>Could not check reply</strong>
            <p>{replyError}</p>
          </div>
        </div>
      )}

      {pendingReply ? (
        <ChangePreview
          replyText={pendingReply.replyText}
          changes={pendingReply.changes}
          onApply={handleApply}
          onCancel={onCancelPreview}
        />
      ) : (
        <form onSubmit={handleSubmit}>
          <label htmlFor="client-reply-textarea" className="field-label">
            Client&apos;s follow-up message
          </label>
          <textarea
            id="client-reply-textarea"
            className={`inline-textarea ${isTooLong ? 'input-error' : ''}`}
            rows={4}
            placeholder="Example: Launch by 15 February. UPI only."
            value={replyText}
            disabled={replyLoading}
            onChange={(e) => setReplyText(e.target.value)}
          />

          <div className="input-meta-row">
            <span
              className={`char-counter ${isTooLong ? 'text-danger' : ''}`}
              aria-live="polite"
            >
              {charCount.toLocaleString()} / {MAX_REPLY_CHARS.toLocaleString()} characters
            </span>

            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={replyLoading || isEmpty || isTooLong}
            >
              {replyLoading ? 'Checking reply quotes...' : 'Check reply'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}