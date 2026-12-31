import React from 'react';

// Shows friendly API/input errors while keeping whatever text the user typed.
export default function ErrorBanner({ error, onRetry, onDismiss }) {
  if (!error) return null;

  return (
    <div className="error-banner" role="alert">
      <div className="error-banner-text">
        <strong>Could not complete request</strong>
        <p>{error.message}</p>
      </div>
      <div className="error-banner-actions">
        {onRetry && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
            Retry
          </button>
        )}
        {onDismiss && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onDismiss}>
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}