import { TOPICS, TOPIC_MAP } from './topics.js';
import { findAllQuoteMatches, getSentenceAt } from './normalize.js';

// Verification pipeline V1 to V6.
// Strict rule: verification can ONLY downgrade or reject — never upgrade to "confirmed".

const NUMBER_WORD_MAP = {
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
};

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will',
  'should', 'must', 'need', 'needs', 'want', 'wants', 'website', 'site',
]);

// Ignore "fast food" / "fast-food" so it is not flagged as vague speed wording.
const VAGUE_WORD_REGEX =
  /\b(modern|simple|clean|nice|good|fast(?!\s*[-]?\s*food\b)|quick|quickly|asap|soon|user-friendly|user friendly|professional|sleek|cool|some|few|etc)\b/i;

const LIKE_BRAND_REGEX = /\blike\s+[A-Z][A-Za-z0-9-]+\b/;

// English + Hinglish negation words (catches "blog nahi chahiye", "no blog", etc.).
const NEGATION_REGEX =
  /\b(no|not|never|none|nothing|without|don't|dont|doesn't|doesnt|didn't|didnt|won't|wont|can't|cant|cannot|shouldn't|shouldnt|exclude|excluding|skip|avoid|nahi|nahin|nhi|mat|bina)\b/i;

// English + Hinglish hedging words.
const HEDGING_REGEX =
  /\b(maybe|later|probably|perhaps|possibly|might|could|if possible|eventually|someday|not sure|unsure|tbd|shayad|baad mein)\b/i;

const MONTH_REGEX =
  /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi;

function extractTokensForContext(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

// When a phrase appears multiple times, pick the match whose sentence matches the statement best.
function pickBestMatch(matches, sourceText, statement) {
  if (matches.length <= 1) return matches[0];

  const stmtWords = extractTokensForContext(statement);
  if (stmtWords.length === 0) return matches[0];

  let best = matches[0];
  let bestScore = -1;

  for (const m of matches) {
    const sentence = getSentenceAt(sourceText, m.start, m.end).toLowerCase();
    let score = 0;
    for (const word of stmtWords) {
      if (sentence.includes(word)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  return best;
}

function extractNumbersAndMonths(text) {
  let cleaned = String(text || '').toLowerCase();

  // Convert number words one..twelve to digits 1..12 so "five pages" matches "5 pages".
  cleaned = cleaned.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,
    (w) => NUMBER_WORD_MAP[w] || w
  );

  // Remove commas inside numbers like 35,000 -> 35000.
  cleaned = cleaned.replace(/(\d),(\d)/g, '$1$2');

  const found = new Set();

  const nums = cleaned.match(/\d+/g) || [];
  for (const n of nums) {
    found.add(String(Number(n)));
  }

  const months = cleaned.match(MONTH_REGEX) || [];
  for (const m of months) {
    found.add(`month:${m.slice(0, 3)}`);
  }

  return found;
}

export function verifyPoint(
  rawPoint,
  sourceText,
  sourceLabel = 'request',
  pointId = 'pt-1'
) {
  const topic = TOPIC_MAP[rawPoint?.topic] ? rawPoint.topic : 'deliverables';
  const topicInfo = TOPIC_MAP[topic];
  const statement = String(rawPoint?.statement || '').trim();
  const rawQuotes = Array.isArray(rawPoint?.quotes) ? rawPoint.quotes : [];

  // V1: Check every quote exists in sourceText and store original start/end offsets.
  const evidence = [];
  const seenOffsets = new Set();

  for (const q of rawQuotes) {
    const matches = findAllQuoteMatches(sourceText, q);
    if (matches.length === 0) continue;

    const chosen = pickBestMatch(matches, sourceText, statement);
    const key = `${chosen.start}:${chosen.end}`;
    if (seenOffsets.has(key)) continue;
    seenOffsets.add(key);

    evidence.push({
      source: sourceLabel,
      quote: chosen.quote,
      start: chosen.start,
      end: chosen.end,
    });
  }

  if (evidence.length === 0) {
    return {
      accepted: false,
      rejected: {
        id: pointId,
        topic,
        statement: statement || '(empty claim)',
        reason: 'Blocked (V1): not supported by any exact quote in the client text.',
      },
    };
  }

  let status = rawPoint?.status === 'confirmed' ? 'confirmed' : 'unclear';
  let reason = String(rawPoint?.reason || '').trim();
  let question = String(rawPoint?.question || '').trim();
  const kind = rawPoint?.kind || 'other';
  const blocks = rawPoint?.blocks || topicInfo?.defaultBlocks || 'scope';
  const checks = [];

  const joinedQuotes = evidence.map((e) => e.quote).join(' ');
  const joinedSentences = evidence
    .map((e) => getSentenceAt(sourceText, e.start, e.end))
    .join(' ');

  function downgrade(code, detail, fallbackQuestion) {
    status = 'unclear';
    checks.push(`Downgraded (${code}): ${detail}`);
    if (!reason) reason = detail;
    if (!question) {
      question = fallbackQuestion || topicInfo?.defaultQuestion || 'Could you confirm this detail?';
    }
  }

  if (status === 'confirmed') {
    // V2: Every number or month in statement must appear in the matched quotes/sentences.
    const stmtTokens = extractNumbersAndMonths(statement);
    const quoteTokens = extractNumbersAndMonths(joinedQuotes);
    const invented = [];
    for (const tok of stmtTokens) {
      if (!quoteTokens.has(tok)) {
        invented.push(tok.replace(/^month:/, ''));
      }
    }
    if (invented.length > 0) {
      downgrade(
        'V2',
        `statement mentions number/date (${invented.join(', ')}) not written in the quote`
      );
    }
  }

  if (status === 'confirmed') {
    // V3: Vague words or "like <Brand>" references cannot be Confirmed.
    const vagueMatch = joinedQuotes.match(VAGUE_WORD_REGEX);
    const brandMatch = joinedQuotes.match(LIKE_BRAND_REGEX);
    if (vagueMatch) {
      downgrade(
        'V3',
        `relies on vague wording ("${vagueMatch[1]}")`,
        `What specifically do you mean by "${vagueMatch[1]}"?`
      );
    } else if (brandMatch) {
      downgrade(
        'V3',
        `relies on a loose reference ("${brandMatch[0]}")`,
        `What exact things do you like about "${brandMatch[0]}"?`
      );
    }
  }

  if (status === 'confirmed' && kind !== 'exclusion') {
    // V4: Negated sentences cannot be confirmed as wanted features/deliverables.
    const negMatch = joinedSentences.match(NEGATION_REGEX);
    if (negMatch) {
      downgrade(
        'V4',
        `source sentence contains negation ("${negMatch[1]}")`,
        'Could you confirm whether you want this included or excluded?'
      );
    }
  }

  if (status === 'confirmed') {
    // V5: Hedging words ("maybe", "later", "shayad") cannot be Confirmed.
    const hedgeMatch = joinedSentences.match(HEDGING_REGEX);
    if (hedgeMatch) {
      downgrade(
        'V5',
        `source sentence contains hedging ("${hedgeMatch[1]}")`,
        'Should this be included now or left for a later phase?'
      );
    }
  }

  // Also record V3/V4/V5 note on already-unclear cards so "Why?" is always informative.
  if (status === 'unclear' && checks.length === 0) {
    const vagueMatch = joinedQuotes.match(VAGUE_WORD_REGEX);
    const hedgeMatch = joinedSentences.match(HEDGING_REGEX);
    if (vagueMatch) {
      checks.push(`Downgraded (V3): relies on vague wording ("${vagueMatch[1]}")`);
    } else if (hedgeMatch) {
      checks.push(`Downgraded (V5): source sentence contains hedging ("${hedgeMatch[1]}")`);
    } else {
      checks.push('Marked unclear for client confirmation');
    }
    if (!question) {
      question = topicInfo?.defaultQuestion || 'Could you clarify this point?';
    }
  }

  return {
    accepted: true,
    point: {
      id: pointId,
      topic,
      kind,
      statement,
      status,
      evidence,
      reason: status === 'confirmed' ? '' : reason,
      question: status === 'confirmed' ? '' : question,
      blocks,
      origin: 'ai',
      edited: false,
      checks,
    },
  };
}

export function verifyAnalysis(aiOutput, sourceText, sourceLabel = 'request') {
  const rawPoints = Array.isArray(aiOutput?.points) ? aiOutput.points : [];
  const rawCoverage = Array.isArray(aiOutput?.coverage) ? aiOutput.coverage : [];

  const points = [];
  const rejected = [];
  const coveredTopics = new Set();
  let counter = 1;

  for (const rawPoint of rawPoints) {
    const id = `${sourceLabel}-pt-${counter++}`;
    const res = verifyPoint(rawPoint, sourceText, sourceLabel, id);
    if (res.accepted) {
      points.push(res.point);
      coveredTopics.add(res.point.topic);
    } else if (res.rejected) {
      rejected.push(res.rejected);
    }
  }

  const coverageByTopic = new Map();
  for (const cov of rawCoverage) {
    if (cov && cov.topic) {
      coverageByTopic.set(cov.topic, cov);
    }
  }

  for (const topic of TOPICS) {
    if (coveredTopics.has(topic.id)) continue;

    const cov = coverageByTopic.get(topic.id);
    if (cov && cov.applicable === false) {
      points.push({
        id: `${sourceLabel}-na-${topic.id}`,
        topic: topic.id,
        kind: 'other',
        statement: `${topic.label} is marked not applicable.`,
        status: 'not_applicable',
        evidence: [],
        reason: cov.whyNotApplicable || 'Marked not applicable for this project type.',
        question: '',
        blocks: 'none',
        origin: 'ai',
        edited: false,
        checks: ['Marked not applicable for this project type (you can switch it back on)'],
      });
    } else {
      points.push({
        id: `${sourceLabel}-missing-${topic.id}`,
        topic: topic.id,
        kind: 'other',
        statement: `${topic.label} is not mentioned in the request.`,
        status: 'missing',
        evidence: [],
        reason: 'Not mentioned in the pasted request.',
        question: (cov?.question || '').trim() || topic.defaultQuestion,
        blocks: cov?.blocks || topic.defaultBlocks,
        origin: 'ai',
        edited: false,
        checks: ['Added by code: required topic missing from request'],
      });
    }
  }

  return { points, rejected };
}

// V6: Can ONLY downgrade Confirmed -> Unclear. Never upgrades anything.
export function applySecondOpinion(points, results = []) {
  const byId = new Map();
  for (const r of Array.isArray(results) ? results : []) {
    if (r && r.id) byId.set(r.id, r);
  }

  return (Array.isArray(points) ? points : []).map((point) => {
    if (point.status !== 'confirmed') return point;

    const check = byId.get(point.id);
    if (!check) return point;

    if (check.supported === false) {
      const topicInfo = TOPIC_MAP[point.topic];
      const why = (check.reason || 'Not clearly confirmed by the quote.').trim();
      return {
        ...point,
        status: 'unclear',
        reason: why,
        question:
          point.question ||
          topicInfo?.defaultQuestion ||
          'Could you confirm this detail?',
        checks: [
          ...(point.checks || []),
          `Downgraded (V6): second-opinion check rejected confirmation: ${why}`,
        ],
      };
    }

    return {
      ...point,
      checks: [
        ...(point.checks || []),
        'Passed (V6): verified by second-opinion check',
      ],
    };
  });
}