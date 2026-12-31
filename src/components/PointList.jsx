import React from 'react';
import PointCard from './PointCard.jsx';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'unclear', label: 'Unclear' },
  { id: 'missing', label: 'Missing' },
];

export default function PointList({
  points,
  rejected,
  filter,
  selectedPointId,
  onFilterChange,
  onSelectPoint,
}) {
  const counts = {
    all: points.length,
    confirmed: points.filter((p) => p.status === 'confirmed').length,
    unclear: points.filter((p) => p.status === 'unclear').length,
    missing: points.filter((p) => p.status === 'missing').length,
  };

  const visiblePoints =
    filter === 'all'
      ? points
      : points.filter((p) => p.status === filter);

  return (
    <section className="points-section" aria-label="Extracted project points">
      <div className="filter-bar" role="group" aria-label="Filter points by status">
        {FILTER_OPTIONS.map((opt) => {
          const isActive = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={`filter-chip ${isActive ? 'filter-chip-active' : ''}`}
              aria-pressed={isActive}
              onClick={() => onFilterChange(opt.id)}
            >
              <span>{opt.label}</span>
              <span className="chip-count">{counts[opt.id]}</span>
            </button>
          );
        })}
      </div>

      {visiblePoints.length === 0 ? (
        <div className="card empty-filter-card">
          <p className="muted-text">
            No points match this filter right now. Try switching back to All.
          </p>
        </div>
      ) : (
        <div className="points-stack" aria-live="polite">
          {visiblePoints.map((point) => (
            <PointCard
              key={point.id}
              point={point}
              isSelected={selectedPointId === point.id}
              onSelect={onSelectPoint}
            />
          ))}
        </div>
      )}

      {Array.isArray(rejected) && rejected.length > 0 && (
        <details className="card blocked-panel">
          <summary className="blocked-summary">
            Blocked: not supported by the client&apos;s words ({rejected.length})
          </summary>
          <p className="muted-text blocked-intro">
            Our code verification removed these AI claims because no matching
            quote existed in the pasted request.
          </p>
          <ul className="blocked-list">
            {rejected.map((item) => (
              <li key={item.id}>
                <strong>{item.statement}</strong>
                <div className="muted-text">{item.reason}</div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}