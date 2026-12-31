import React, { useState, useRef } from 'react';
import {
  buildBriefSections,
  buildBriefMarkdown,
} from '../../shared/buildBrief.js';

// Editable project brief built purely in code from confirmed/approved points.
export default function BriefEditor({
  points,
  projectType,
  customBriefText,
  onSetCustomBrief,
  onNotify,
}) {
  const [isEditingRaw, setIsEditingRaw] = useState(false);
  const [manualCopyText, setManualCopyText] = useState('');
  const fallbackRef = useRef(null);

  const sections = buildBriefSections(points);
  const generatedMarkdown = buildBriefMarkdown(points, projectType);
  const activeMarkdown =
    customBriefText !== null ? customBriefText : generatedMarkdown;

  async function handleCopyBrief() {
    setManualCopyText('');
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(activeMarkdown);
      onNotify('Brief copied to clipboard.');
    } catch {
      // Edge case: clipboard blocked — show selected text for manual Ctrl+C.
      setManualCopyText(activeMarkdown);
      setTimeout(() => {
        if (fallbackRef.current) {
          fallbackRef.current.focus();
          fallbackRef.current.select();
        }
      }, 0);
    }
  }

  function handleDownloadMd() {
    const slug = (projectType || 'project')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const filename = `briefready-${slug || 'brief'}.md`;

    const blob = new Blob([activeMarkdown], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${filename}`);
  }

  function handlePrintPdf() {
    window.print();
  }

  return (
    <section className="card brief-card" aria-labelledby="brief-heading">
      <div className="send-section-head">
        <div>
          <h2 id="brief-heading">
            Project Brief{projectType ? `: ${projectType}` : ''}
          </h2>
          <p className="muted-text">
            Built by code from confirmed details only. Anything unresolved stays
            &ldquo;To be confirmed&rdquo;.
          </p>
        </div>

        <div className="send-actions no-print">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleCopyBrief}
          >
            Copy brief
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleDownloadMd}
          >
            Download .md
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handlePrintPdf}
          >
            Save as PDF
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              if (!isEditingRaw && customBriefText === null) {
                onSetCustomBrief(generatedMarkdown);
              }
              setIsEditingRaw((prev) => !prev);
            }}
          >
            {isEditingRaw ? 'Preview view' : 'Edit text'}
          </button>
        </div>
      </div>

      {customBriefText !== null && (
        <div className="info-banner small-banner no-print">
          <span>You are viewing custom edits to the brief text.</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onSetCustomBrief(null);
              setIsEditingRaw(false);
              onNotify('Brief synced back to your points.');
            }}
          >
            Reset to synced brief
          </button>
        </div>
      )}

      {manualCopyText && (
        <div className="clipboard-fallback no-print" role="region" aria-label="Manual copy box">
          <p className="small-label">
            Clipboard access was blocked by your browser. Press Ctrl+C (or Cmd+C) to copy:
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

      {isEditingRaw ? (
        <div>
          <label htmlFor="brief-markdown-editor" className="field-label">
            Edit brief (Markdown)
          </label>
          <textarea
            id="brief-markdown-editor"
            className="request-textarea brief-raw-editor"
            rows={16}
            value={activeMarkdown}
            onChange={(e) => onSetCustomBrief(e.target.value)}
          />
        </div>
      ) : customBriefText !== null ? (
        <pre className="brief-custom-preview">{customBriefText}</pre>
      ) : (
        <div className="brief-sections">
          {sections.map((section) => (
            <div
              key={section.topic}
              className={`brief-section brief-state-${section.state}`}
            >
              <h3>{section.heading}</h3>
              {section.lines.length === 1 ? (
                <p>{section.lines[0]}</p>
              ) : (
                <ul>
                  {section.lines.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}