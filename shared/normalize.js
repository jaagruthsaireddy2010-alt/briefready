// Normalises text for quote matching while keeping start/end maps back to the original string.
// Also splits text into non-overlapping segments for safe React proof highlighting.

const SINGLE_QUOTE_CHARS = new Set(['\u2018', '\u2019', '\u201A', '\u201B']);
const DOUBLE_QUOTE_CHARS = new Set(['\u201C', '\u201D', '\u201E', '\u201F']);

const STATUS_PRIORITY = {
  unclear: 4,
  missing: 3,
  confirmed: 2,
  not_applicable: 1,
};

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

// Splits text into clean, non-overlapping segments for React rendering.
// Each span is { start, end, pointId, status }.
export function buildHighlightSegments(text, spans = []) {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }

  const validSpans = [];
  if (Array.isArray(spans)) {
    for (const span of spans) {
      if (!span || typeof span.start !== 'number' || typeof span.end !== 'number') {
        continue;
      }
      const start = Math.max(0, Math.min(span.start, text.length));
      const end = Math.max(0, Math.min(span.end, text.length));
      if (end <= start) continue;
      validSpans.push({
        start,
        end,
        pointId: span.pointId,
        status: span.status || 'unclear',
      });
    }
  }

  if (validSpans.length === 0) {
    return [
      {
        start: 0,
        end: text.length,
        text,
        pointIds: [],
        statusByPointId: {},
        defaultStatus: null,
      },
    ];
  }

  // Collect every boundary point so overlapping spans split cleanly without losing characters.
  const boundarySet = new Set([0, text.length]);
  for (const s of validSpans) {
    boundarySet.add(s.start);
    boundarySet.add(s.end);
  }
  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  const segments = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1];
    if (segEnd <= segStart) continue;

    const covering = validSpans.filter(
      (s) => s.start <= segStart && s.end >= segEnd
    );

    const pointIds = [];
    const statusByPointId = {};
    let defaultStatus = null;
    let bestPriority = -1;

    for (const s of covering) {
      if (!statusByPointId[s.pointId]) {
        pointIds.push(s.pointId);
        statusByPointId[s.pointId] = s.status;
      }
      const prio = STATUS_PRIORITY[s.status] ?? 0;
      if (prio > bestPriority) {
        bestPriority = prio;
        defaultStatus = s.status;
      }
    }

    segments.push({
      start: segStart,
      end: segEnd,
      text: text.slice(segStart, segEnd),
      pointIds,
      statusByPointId,
      defaultStatus,
    });
  }

  return segments;
}