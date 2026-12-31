// Normalises text for quote matching while keeping start/end maps back to the original string.
// This lets us highlight exact original characters even when spaces or smart quotes differ.

const SINGLE_QUOTE_CHARS = new Set(['\u2018', '\u2019', '\u201A', '\u201B']);
const DOUBLE_QUOTE_CHARS = new Set(['\u201C', '\u201D', '\u201E', '\u201F']);

function normalizeChar(ch) {
  if (SINGLE_QUOTE_CHARS.has(ch)) return "'";
  if (DOUBLE_QUOTE_CHARS.has(ch)) return '"';
  return ch.toLowerCase();
}

export function normalizeWithMap(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return { normalized: '', startMap: [], endMap: [] };
  }

  const chars = [];
  const startMap = [];
  const endMap = [];

  let inSpace = false;
  let spaceStart = -1;
  let spaceEnd = -1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (/\s/.test(ch)) {
      if (chars.length === 0) {
        // Ignore leading whitespace
        continue;
      }
      if (!inSpace) {
        inSpace = true;
        spaceStart = i;
      }
      spaceEnd = i + 1;
      continue;
    }

    if (inSpace) {
      // Emit one space for the whole whitespace run
      chars.push(' ');
      startMap.push(spaceStart);
      endMap.push(spaceEnd);
      inSpace = false;
    }

    const mapped = normalizeChar(ch);
    for (let k = 0; k < mapped.length; k++) {
      chars.push(mapped[k]);
      startMap.push(i);
      endMap.push(i + 1);
    }
  }

  return {
    normalized: chars.join(''),
    startMap,
    endMap,
  };
}

// Finds every exact occurrence of quote inside sourceText and returns original [start, end) ranges.
export function findAllQuoteMatches(sourceText, quote) {
  if (typeof sourceText !== 'string' || typeof quote !== 'string') {
    return [];
  }

  const src = normalizeWithMap(sourceText);
  const q = normalizeWithMap(quote);

  if (!q.normalized || !src.normalized) {
    return [];
  }

  const matches = [];
  let searchFrom = 0;

  while (searchFrom <= src.normalized.length - q.normalized.length) {
    const idx = src.normalized.indexOf(q.normalized, searchFrom);
    if (idx === -1) break;

    const lastNormIdx = idx + q.normalized.length - 1;
    const origStart = src.startMap[idx];
    const origEnd = src.endMap[lastNormIdx];

    matches.push({
      start: origStart,
      end: origEnd,
      quote: sourceText.slice(origStart, origEnd),
    });

    searchFrom = idx + 1;
  }

  return matches;
}

// Returns the sentence (or line) that contains the [start, end) character range.
export function getSentenceAt(text, start, end) {
  if (typeof text !== 'string' || text.length === 0) return '';

  const safeStart = Math.max(0, Math.min(start, text.length));
  const safeEnd = Math.max(safeStart, Math.min(end, text.length));

  // Walk backward until sentence boundary (. ! ? followed by space, or newline)
  let sentStart = 0;
  for (let i = safeStart - 1; i >= 0; i--) {
    const ch = text[i];
    if (ch === '\n' || ch === '\r') {
      sentStart = i + 1;
      break;
    }
    if ((ch === '.' || ch === '!' || ch === '?') && /\s/.test(text[i + 1] || ' ')) {
      sentStart = i + 1;
      break;
    }
  }

  // Walk forward until sentence boundary
  let sentEnd = text.length;
  for (let i = safeEnd; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n' || ch === '\r') {
      sentEnd = i;
      break;
    }
    if ((ch === '.' || ch === '!' || ch === '?') && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      sentEnd = i + 1;
      break;
    }
  }

  return text.slice(sentStart, sentEnd).trim();
}