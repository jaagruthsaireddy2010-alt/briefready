import React from 'react';
import PrivacyNotice from './PrivacyNotice.jsx';

const MAX_CHARS = 6000;

export const EXAMPLE_REQUESTS = [
  {
    id: 'vague',
    label: 'Try vague example',
    text: 'Build a modern website for my bakery quickly. Need online ordering.',
  },
  {
    id: 'detailed',
    label: 'Try detailed example',
    text: 'We need a 4-page website for GreenLeaf Dental Clinic in Bengaluru: Home, Services, About Us, and Contact. Main goal is to get new patients to book appointments online. Target audience is local families aged 25 to 55. Must-have features are a WhatsApp chat button and an appointment request form. We will send all text, doctor photos, and our green-and-white brand logo by 10 January. Target launch is 30 January. Budget is 35,000 INR. Please host it on Vercel with our existing domain greenleafdental.in. Dr. Rao will review and approve pages. Project is done when all 4 pages work on mobile and the form sends emails to the clinic desk. No blog and no online payments needed.',
  },
  {
    id: 'mixed',
    label: 'Try mixed-language example',
    text: 'Mujhe 5 din mein ek shop website chahiye, payment UPI se. Home page aur product catalogue hona chahiye. Design thoda clean aur simple rakhna, aur WhatsApp order button bhi add kar dena. Photos main kal bhej dunga.',
  },
];

// Replaces emails and phone numbers in the box BEFORE sending so the user sees exact text sent.
export function redactContactDetails(text) {
  let count = 0;

  // 1. Replace email addresses
  let cleaned = text.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    () => {
      count += 1;
      return '[email removed]';
    }
  );

  // 2. Replace phone numbers (10 to 15 digits, skipping dates and budgets with commas)
  cleaned = cleaned.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,5}/g,
    (match) => {
      if (match.includes(',')) return match;
      if (/^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/.test(match.trim())) return match;
      const digits = match.replace(/\D/g, '');
      if (digits.length >= 10 && digits.length <= 15) {
        count += 1;
        return '[phone removed]';
      }
      return match;
    }
  );

  return { cleaned, count };
}

export default function InputPanel({
  value,
  loading,
  onChange,
  onAnalyze,
  onRunExample,
  onRedactNotice,
}) {
  const charCount = value.length;
  const isTooLong = charCount > MAX_CHARS;
  const isEmpty = value.trim().length === 0;

  function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    onAnalyze(value);
  }

  function handleRedactClick() {
    const { cleaned, count } = redactContactDetails(value);
    if (count > 0) {
      onChange(cleaned);
      onRedactNotice(`Removed ${count} contact detail${count === 1 ? '' : 's'} before sending.`);
    } else {
      onRedactNotice('No email addresses or phone numbers found to remove.');
    }
  }

  return (
    <section className="card input-panel" aria-labelledby="paste-heading">
      <div className="panel-head">
        <h2 id="paste-heading">Paste a client project request</h2>
        <p className="muted-text">
          Paste a chat, WhatsApp message, or email. BriefReady separates what is
          confirmed from what is vague or missing, and quotes the client&apos;s exact words.
        </p>
      </div>

      <div className="examples-row" aria-label="Example project requests">
        <span className="examples-label">Try an example:</span>
        {EXAMPLE_REQUESTS.map((example) => (
          <button
            key={example.id}
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loading}
            onClick={() => onRunExample(example.text)}
          >
            {example.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <label htmlFor="request-textarea" className="field-label">
          Client request text
        </label>
        <textarea
          id="request-textarea"
          className={`request-textarea ${isTooLong ? 'input-error' : ''}`}
          rows={8}
          placeholder="Example: Build a modern website for my bakery quickly. Need online ordering."
          value={value}
          disabled={loading}
          onChange={(e) => onChange(e.target.value)}
        />

        <div className="input-meta-row">
          <span
            className={`char-counter ${isTooLong ? 'text-danger' : ''}`}
            aria-live="polite"
          >
            {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
          </span>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={loading || isEmpty}
            onClick={handleRedactClick}
          >
            Remove contact details
          </button>
        </div>

        <div className="submit-row">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || isEmpty || isTooLong}
          >
            {loading ? 'Checking every quote...' : 'Analyse request'}
          </button>

          {value.length > 0 && !loading && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onChange('')}
            >
              Clear text
            </button>
          )}
        </div>
      </form>

      <PrivacyNotice />
    </section>
  );
}