import React from 'react';

// Shows the original pasted request beside the extracted points.
// Phase 4 will upgrade this to highlight and scroll to exact proof quotes.
export default function SourcePanel({ requestText, onBackToPoints }) {
  return (
    <aside className="card source-panel" aria-labelledby="source-heading">
      <div className="source-header">
        <div>
          <h2 id="source-heading">Original request</h2>
          <p className="muted-text source-hint">
            Exact client wording used to verify every point.
          </p>
        </div>

        {onBackToPoints && (
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-only-btn"
            onClick={onBackToPoints}
          >
            Back to points
          </button>
        )}
      </div>

      <div className="source-text-box" tabIndex={0}>
        {requestText}
      </div>
    </aside>
  );
}