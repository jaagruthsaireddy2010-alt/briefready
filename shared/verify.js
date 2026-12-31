import { TOPICS, TOPIC_MAP } from './topics.js';
import { findAllQuoteMatches, getSentenceAt } from './normalize.js';

// Verification pipeline (V1 to V5 in code, plus V6 helper for second opinion).
// Golden rule: verification ONLY downgrades or rejects. It NEVER upgrades to confirmed.

const NUMBER_WORDS = {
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

const MONTH_MAP = {
  jan: 'january',
  january: 'january',
  feb: 'february',
  february: 'february',
  mar: 'march',
  march: 'march',
  apr: 'april',
  april: 'april',
  may: 'may',
  jun: 'june',
  june: 'june',
  jul: 'july',
  july: 'july',
  aug: 'august',
  august: 'august',
  sep: 'september',
  sept: 'september',
  september: 'september',
  oct: 'october',
  october: 'october',
  nov: 'november',
  november: 'november',
  dec: 'december',
  december: 'december',
};

const DAY_MAP = {
  mon: 'monday',
  monday: 'monday',
  tue: 'tuesday',
  tues: 'tuesday',
  tuesday: 'tuesday',
  wed: 'wednesday',
  wednesday: 'wednesday',
  thu: 'thursday',
  thur: 'thursday',
  thurs: 'thursday',
  thursday: 'thursday',
  fri: 'friday',
  friday: 'friday',
  sat: 'saturday',
  saturday: 'saturday',
  sun: 'sunday',
  sunday: 'sunday',
};

const VAGUE_TERMS = [
  'user-friendly',
  'user friendly',
  'modern',
  'simple',
  'clean',
  'nice',
  'good',
  'fast',
  'quick',
  'quickly',
  'asap',
  'soon',
  'professional',
  'some',
  'few',
  'etc',
];

const NON_BRAND_AFTER_LIKE = new Set([
  'a',
  'an',
  'the',
  'to',
  'my',
  'our',
  'your',
  'their',
  'this',
  'that',
  'these',
  'those',
  'it',
  'them',
  'one',
  'some',
]);

const NEGATION_REGEX =
  /\b(no|not|don't|dont|doesn't|doesnt|didn't|didnt|without|except|never|won't|wont|can't|cant|cannot)\b/i;

const HEDGING_REGEX =
  /\b(maybe|might|probably|if possible|later|thinking of|not sure|around)\b/i;

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'is', 'be',
  'are', 'we', 'i', 'it', 'my', 'our', 'with', 'this', 'that', 'should', 'need',
]);

function getMeaningfulWords(text) {
  const words = (text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  return new Set(words.filter((w) => w.length > 1 && !STOP_WORDS.has(w)));
}

// Pick the occurrence whose sentence matches the statement best; if tied or zero, keep all.
function chooseBestOccurrences(matches, sourceText, statement) {
  if (matches.length <= 1) return matches;

  const stmtWords = getMeaningfulWords(statement);
  if (stmtWords.size === 0) return matches;

  let bestScore = 0;
  const scored = matches.map((m) => {
    const sentence = getSentenceAt(sourceText, m.start, m.end);
    const sentWords = getMeaningfulWords(sentence);
    let score = 0;
    for (const w of stmtWords) {
      if (sentWords.has(w)) score += 1;
    }
    if (score > bestScore) bestScore = score;
    return { match: m, score };
  });

  if (bestScore === 0) return matches;

  const winners = scored.filter((item) => item.score === bestScore);
  if (winners.length === 1) {
    return [winners[0].match];
  }
  return matches;
}

// Extracts numbers (with one..twelve -> 1..12), months, and weekday names.
export function extractNumbersAndDates(text) {
  const tokens = new Set();
  const safe = (text || '').toLowerCase();

  // Digit numbers (strip commas so 50,000 and 50000 match)
  const numMatches = safe.match(/\b\d[\d,]*(?:\.\d+)?\b/g) || [];
  for (const raw of numMatches) {
    const cleaned = raw.replace(/,/g, '');
    tokens.add(cleaned);
  }

  // Words: one..twelve, months, days
  const wordMatches = safe.match(/\b[a-z]+\b/g) || [];
  for (const w of wordMatches) {
    if (NUMBER_WORDS[w]) tokens.add(NUMBER_WORDS[w]);
    if (MONTH_MAP[w]) tokens.add(MONTH_MAP[w]);
    if (DAY_MAP[w]) tokens.add(DAY_MAP[w]);
  }

  return tokens;
}

// Detects vague terms or "like <brand>" phrases in a statement.
function findVagueTerm(statement) {
  const text = statement || '';

  for (const term of VAGUE_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(text)) {
      return term;
    }
  }

  // Check for "like <brand>" while ignoring "would like ..." or "like a/the/to ..."
  const likeRegex = /\b(\w+)?\s*like\s+([a-zA-Z0-9][a-zA-Z0-9.-]*)\b/gi;
  let match;
  while ((match = likeRegex.exec(text)) !== null) {
    const prevWord = (match[1] || '').toLowerCase();
    const nextWord = (match[2] || '').toLowerCase();
    if (prevWord === 'would' || prevWord === 'also' || prevWord === 'really') {
      continue;
    }
    if (NON_BRAND_AFTER_LIKE.has(nextWord)) {
      continue;
    }
    return `like ${match[2]}`;
  }

  return null;
}

// Runs V1 to V5 on a single AI-generated point.
export function verifyPoint(rawPoint, sourceText, sourceLabel = 'request', id = 'pt-1') {
  const checks = [];
  const topicInfo = TOPIC_MAP[rawPoint.topic];
  let status = rawPoint.status === 'confirmed' ? 'confirmed' : 'unclear';
  let reason = rawPoint.reason || '';
  let question = rawPoint.question || '';

  // V1: QUOTE EXISTS
  const evidence = [];
  const seenRanges = new Set();
  const rawQuotes = Array.isArray(rawPoint.quotes) ? rawPoint.quotes : [];

  for (const rawQuote of rawQuotes) {
    if (typeof rawQuote !== 'string' || !rawQuote.trim()) continue;

    const allMatches = findAllQuoteMatches(sourceText, rawQuote);
    if (allMatches.length === 0) {
      checks.push(`V1 removed quote not found in text: "${rawQuote.trim()}"`);
      continue;
    }

    const chosen = chooseBestOccurrences(allMatches, sourceText, rawPoint.statement);
    if (allMatches.length > 1 && chosen.length === 1) {
      checks.push('V1 matched repeated phrase using surrounding sentence context');
    } else if (allMatches.length > 1) {
      checks.push('V1 highlighted all occurrences of repeated phrase');
    }

    for (const m of chosen) {
      const rangeKey = `${m.start}:${m.end}`;
      if (seenRanges.has(rangeKey)) continue;
      seenRanges.add(rangeKey);

      evidence.push({
        source: sourceLabel,
        quote: m.quote,
        start: m.start,
        end: m.end,
      });
    }
  }

  if (evidence.length === 0) {
    return {
      accepted: false,
      rejected: {
        id,
        topic: rawPoint.topic,
        statement: rawPoint.statement,
        originalQuotes: rawQuotes,
        reason: "Blocked: not supported by the client's words.",
        checks: [...checks, 'V1 rejected point: no valid quotes found'],
      },
    };
  }

  const combinedQuotes = evidence.map((e) => e.quote).join(' ');
  const sentences = evidence.map((e) => getSentenceAt(sourceText, e.start, e.end));

  // V2: NUMBERS AND DATES
  const stmtNums = extractNumbersAndDates(rawPoint.statement);
  const quoteNums = extractNumbersAndDates(combinedQuotes);
  const missingNums = [];
  for (const token of stmtNums) {
    if (!quoteNums.has(token)) {
      missingNums.push(token);
    }
  }
  if (missingNums.length > 0) {
    const note = `Downgraded (V2): number or date not in quote (${missingNums.join(', ')})`;
    checks.push(note);
    if (status === 'confirmed') {
      status = 'unclear';
      reason = reason || note;
    }
  }

  // V3: VAGUE WORDS
  const vagueTerm = findVagueTerm(rawPoint.statement);
  if (vagueTerm) {
    const note = `Downgraded (V3): relies on vague wording ("${vagueTerm}")`;
    checks.push(note);
    if (status === 'confirmed') {
      status = 'unclear';
      reason = reason || `The word "${vagueTerm}" can mean different things.`;
      if (!question) {
        question = `What specifically do you mean by "${vagueTerm}"?`;
      }
    }
  }

  // V4: NEGATION (skip when kind is "exclusion", because exclusions are supposed to be negated)
  if (rawPoint.kind !== 'exclusion') {
    for (const sentence of sentences) {
      const negMatch = sentence.match(NEGATION_REGEX);
      if (negMatch) {
        const note = `Downgraded (V4): sentence contains a negation ("${negMatch[1]}")`;
        checks.push(note);
        if (status === 'confirmed') {
          status = 'unclear';
          reason = reason || `Source sentence includes "${negMatch[1]}", so this may not be wanted.`;
          if (!question) {
            question = `Just to confirm, do you want this included or left out: "${rawPoint.statement}"?`;
          }
        }
        break;
      }
    }
  }

  // V5: HEDGING (check both source sentence and statement)
  let hedgeWord = null;
  const stmtHedge = (rawPoint.statement || '').match(HEDGING_REGEX);
  if (stmtHedge) {
    hedgeWord = stmtHedge[1];
  } else {
    for (const sentence of sentences) {
      const sentHedge = sentence.match(HEDGING_REGEX);
      if (sentHedge) {
        hedgeWord = sentHedge[1];
        break;
      }
    }
  }
  if (hedgeWord) {
    const note = `Downgraded (V5): uncertain wording ("${hedgeWord}")`;
    checks.push(note);
    if (status === 'confirmed') {
      status = 'unclear';
      reason = reason || `The client used uncertain wording ("${hedgeWord}").`;
      if (!question) {
        question = `Should we include this now or keep it for later: "${rawPoint.statement}"?`;
      }
    }
  }

  // Ensure unclear points always have a question; confirmed points never have one.
  if (status === 'confirmed') {
    question = '';
  } else if (!question) {
    question = topicInfo
      ? topicInfo.defaultQuestion
      : `Could you clarify: "${rawPoint.statement}"?`;
  }

  return {
    accepted: true,
    point: {
      id,
      topic: rawPoint.topic,
      kind: rawPoint.kind,
      statement: rawPoint.statement.trim(),
      status,
      evidence,
      reason: status === 'confirmed' ? '' : reason,
      question,
      blocks: rawPoint.blocks || (topicInfo ? topicInfo.defaultBlocks : 'none'),
      origin: 'ai',
      edited: false,
      checks,
    },
  };
}

// Verifies the full AI analysis response and adds code-generated Missing / Not Applicable topics.
export function verifyAnalysis(aiOutput, sourceText, sourceLabel = 'request') {
  const verifiedPoints = [];
  const rejected = [];

  const rawPoints = Array.isArray(aiOutput?.points) ? aiOutput.points : [];
  let counter = 1;

  for (const rawPoint of rawPoints) {
    const id = `${sourceLabel}-pt-${counter++}`;
    const result = verifyPoint(rawPoint, sourceText, sourceLabel, id);
    if (result.accepted) {
      verifiedPoints.push(result.point);
    } else {
      rejected.push(result.rejected);
    }
  }

  // Build map of AI coverage items by topic
  const coverageMap = new Map();
  const rawCoverage = Array.isArray(aiOutput?.coverage) ? aiOutput.coverage : [];
  for (const item of rawCoverage) {
    if (item && item.topic && !coverageMap.has(item.topic)) {
      coverageMap.set(item.topic, item);
    }
  }

  // Code decides what is Missing across all 13 fixed topics (fixes W2 & W3)
  const coveredTopics = new Set(verifiedPoints.map((p) => p.topic));

  for (const topic of TOPICS) {
    if (coveredTopics.has(topic.id)) continue;

    const cov = coverageMap.get(topic.id);
    const isApplicable = cov ? cov.applicable !== false : true;

    if (!isApplicable) {
      verifiedPoints.push({
        id: `${sourceLabel}-na-${topic.id}`,
        topic: topic.id,
        kind: 'other',
        statement: cov.whyNotApplicable || `${topic.label} is not applicable to this project.`,
        status: 'not_applicable',
        evidence: [],
        reason: cov.whyNotApplicable || 'Marked not applicable for this type of project.',
        question: cov.question || topic.defaultQuestion,
        blocks: 'none',
        origin: 'ai',
        edited: false,
        checks: ['Marked not applicable by AI (you can switch it back on)'],
      });
    } else {
      const blocks =
        cov && cov.blocks && cov.blocks !== 'none'
          ? cov.blocks
          : topic.defaultBlocks;

      verifiedPoints.push({
        id: `${sourceLabel}-missing-${topic.id}`,
        topic: topic.id,
        kind: 'other',
        statement: `${topic.label} is not mentioned in the request.`,
        status: 'missing',
        evidence: [],
        reason: 'Not mentioned in the pasted request.',
        question: (cov && cov.question) || topic.defaultQuestion,
        blocks,
        origin: 'ai',
        edited: false,
        checks: ['Added by code: required topic missing from request'],
      });
    }
  }

  return {
    points: verifiedPoints,
    rejected,
  };
}

// V6: Applies second-opinion verdicts from a second provider (Groq). Can only downgrade.
export function applySecondOpinion(points, v6Results) {
  if (!Array.isArray(v6Results) || v6Results.length === 0) {
    return points;
  }

  const verdictMap = new Map();
  for (const item of v6Results) {
    if (item && item.id) {
      verdictMap.set(item.id, item);
    }
  }

  return points.map((point) => {
    if (point.status !== 'confirmed') return point;

    const verdict = verdictMap.get(point.id);
    if (!verdict) return point;

    if (verdict.supported === false) {
      const topicInfo = TOPIC_MAP[point.topic];
      const detail = verdict.reason ? `: ${verdict.reason}` : '';
      return {
        ...point,
        status: 'unclear',
        reason: verdict.reason || 'Second-opinion check said the quote does not directly confirm this.',
        question:
          point.question ||
          (topicInfo ? topicInfo.defaultQuestion : `Could you confirm: "${point.statement}"?`),
        checks: [
          ...point.checks,
          `Downgraded (V6): second-opinion check rejected confirmation${detail}`,
        ],
      };
    }

    return {
      ...point,
      checks: [...point.checks, 'Passed (V6): verified by second-opinion check'],
    };
  });
}