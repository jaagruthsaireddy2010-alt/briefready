import React, { useEffect, useRef } from 'react';
import { buildHighlightSegments } from '../../shared/normalize.js';

// Renders a single source block (original request or a client reply) using React elements only.
// Never uses dangerouslySetInnerHTML.
function HighlightedTextBlock({
  sourceId,
  label,
  text,
  spans,
  selectedPointId,
  onSelectPointFromSource,
}) {
  const segments = buildHighlightSegments(text, spans);

  function pickNextPointId(pointIds) {
    if (pointIds.length === 1) return pointIds[0];
    // If an overlapping highlight is clicked again, cycle to the next linked point.
    const currentIdx = pointIds.indexOf(selectedPointId);
    if (currentIdx !== -1) {
      return pointIds[(currentIdx + 1) % pointIds.length];
    }
    return pointIds[0];
  }

  function handleActivate(pointIds) {
    const nextId = pickNextPointId(pointIds);
    if (nextId) {
      onSelectPointFromSource(nextId);
    }
  }

  return (
    <div className="source-block" data-source-id={sourceId}>
      {label && <h3 className="source-block-label">{label}</h3>}
      <div className="source-text-box" tabIndex={0}>
        {segments.map((seg) => {
          if (seg.pointIds.length === 0) {
            return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
          }

          const isActive =
            Boolean(selectedPointId) && seg.pointIds.includes(selectedPointId);
          const status = isActive
            ? seg.statusByPointId[selectedPointId] || seg.defaultStatus
            : seg.defaultStatus;

          const overlapNote =
            seg.pointIds.length > 1
              ? ` (links to ${seg.pointIds.length} points; click again to switch)`
              : '';

          return (
            <mark
              key={`${seg.start}-${seg.end}`}
              role="button"
              tabIndex={0}
              data-active-highlight={isActive ? 'true' : 'false'}
              className={`proof-mark proof-${status} ${isActive ? 'proof-active' : ''}`}
              aria-pressed={isActive}
              aria-label={`Quoted phrase: ${seg.text}. Status: ${status}.${overlapNote}`}
              title={`Click to view linked ${status} point${overlapNote}`}
              onClick={() => handleActivate(seg.pointIds)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleActivate(seg.pointIds);
                }
              }}
            >
              {seg.text}
            </mark>
          );
        })}
      </div>
    </div>
  );
}

export default function SourcePanel({
  requestText,
  replies = [],
  points = [],
  selectedPointId,
  scrollTrigger,
  onSelectPointFromSource,
  onBackToPoints,
}) {
  const containerRef = useRef(null);

  // Collect evidence spans grouped by source ("request", "reply-1", "reply-2", ...).
  const spansBySource = {};
  for (const point of points) {
    if (!Array.isArray(point.evidence)) continue;
    for (const ev of point.evidence) {
      if (!ev || typeof ev.start !== 'number' || typeof ev.end !== 'number') {
        continue;
      }
      const key = ev.source || 'request';
      if (!spansBySource[key]) spansBySource[key] = [];
      spansBySource[key].push({
        start: ev.start,
        end: ev.end,
        pointId: point.id,
        status: point.status,
      });
    }
  }

  const selectedPoint = points.find((p) => p.id === selectedPointId) || null;
  const selectedHasQuotes = Boolean(
    selectedPoint &&
      Array.isArray(selectedPoint.evidence) &&
      selectedPoint.evidence.length > 0
  );

  // Scroll the active highlighted phrase into view whenever a point is selected.
  useEffect(() => {
    if (!selectedPointId || !containerRef.current) return;
    const activeMark = containerRef.current.querySelector(
      '[data-active-highlight="true"]'
    );
    if (!activeMark) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    activeMark.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'center',
      inline: 'nearest',
    });
  }, [selectedPointId, scrollTrigger]);

  return (
    <aside
      ref={containerRef}
      className="card source-panel"
      aria-labelledby="source-heading"
    >
      <div className="source-header">
        <div>
          <h2 id="source-heading">Original request</h2>
          <p className="muted-text source-hint">
            Click any point on the right, or click a highlighted phrase here.
          </p>
        </div>

        {onBackToPoints && (
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-only-btn"
            onClick={onBackToPoints}
          >
            &larr; Back to points
          </button>
        )}
      </div>

      <div className="highlight-legend" aria-label="Highlight colour key">
        <span className="legend-item">
          <span className="legend-swatch swatch-confirmed" aria-hidden="true" />
          Confirmed
        </span>
        <span className="legend-item">
          <span className="legend-swatch swatch-unclear" aria-hidden="true" />
          Unclear
        </span>
      </div>

      {selectedPoint && !selectedHasQuotes && (
        <p className="source-no-quote-note" role="status">
          The selected point has no quote in the original text (it was marked{' '}
          <strong>{selectedPoint.status.replace('_', ' ')}</strong>).
        </p>
      )}

      <HighlightedTextBlock
        sourceId="request"
        label={replies.length > 0 ? 'Initial request' : ''}
        text={requestText}
        spans={spansBySource.request || []}
        selectedPointId={selectedPointId}
        onSelectPointFromSource={onSelectPointFromSource}
      />

      {replies.map((reply) => (
        <HighlightedTextBlock
          key={reply.id}
          sourceId={reply.id}
          label={`Client reply #${reply.number}`}
          text={reply.text}
          spans={spansBySource[reply.id] || []}
          selectedPointId={selectedPointId}
          onSelectPointFromSource={onSelectPointFromSource}
        />
      ))}
    </aside>
  );
}