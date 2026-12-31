import React from 'react';

// Honest privacy notice required for free-tier Gemini and Groq usage (fixes W10).
export default function PrivacyNotice() {
  return (
    <p className="privacy-notice">
      Your text is sent to Google&apos;s Gemini API, and parts of it to Groq for
      a second check. On the free tier Google may use it to improve its
      products. Do not paste passwords or private details.
    </p>
  );
}