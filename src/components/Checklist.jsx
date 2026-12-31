import React from 'react';
import { buildChecklistItems } from '../../shared/buildBrief.js';

// Deliverables checklist generated ONLY from confirmed deliverables and features.
export default function Checklist({
  points,
  checkedIds,
  onToggleItem,
}) {
  const items = buildChecklistItems(points);
  const doneCount = items.filter((item) => checkedIds.includes(item.id)).length;

  return (
    <section className="card" aria-labelledby="checklist-heading">
      <div className="send-section-head">
        <div>
          <h2 id="checklist-heading">Deliverables Checklist</h2>
          <p className="muted-text">
            Only confirmed deliverables and features appear here. Unclear or
            missing items are left out until the client confirms them.
          </p>
        </div>
        {items.length > 0 && (
          <span className="checklist-counter">
            {doneCount} / {items.length} ticked
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="empty-state-box">
          <p className="muted-text">
            No confirmed deliverables or features yet. Go back to Review to
            verify points, or send the client questions first.
          </p>
        </div>
      ) : (
        <ul className="checklist-list">
          {items.map((item) => {
            const checked = checkedIds.includes(item.id);
            return (
              <li
                key={item.id}
                className={`checklist-row ${checked ? 'checklist-done' : ''}`}
              >
                <label className="checklist-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleItem(item.id)}
                  />
                  <span>{item.text}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}