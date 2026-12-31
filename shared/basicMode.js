import { TOPICS, TOPIC_MAP } from './topics.js';

// Rule-based backup when both AI providers fail (fixes W9).
// Golden rule: Basic mode NEVER marks anything "confirmed" — only "unclear" or "missing".

const VAGUE_REGEX =
  /\b(modern|simple|clean|nice|good|fast|quick|quickly|asap|soon|user-friendly|user friendly|professional|some|few|etc)\b/i;

const DATE_OR_TIME_REGEX =
  /\b(\d+\s*(?:days?|weeks?|months?|din|hafta)|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|deadline|launch|tomorrow|next week|by\s+\d)\b/i;

const TOPIC_RULES = [
  {
    topic: 'exclusions_support',
    kind: 'exclusion',
    regex: /\b(don't need|dont need|do not need|no blog|without|exclude|out of scope|not needed|support|maintenance)\b/i,
  },
  {
    topic: 'budget',
    kind: 'constraint',
    regex: /\b(budget|cost|price|inr|rs\.?|rupees?|usd|eur|\$|₹|lakh|thousand|\d{3,6}\s*(?:inr|rs|usd))\b/i,
  },
  {
    topic: 'timeline',
    kind: 'date',
    regex: DATE_OR_TIME_REGEX,
  },
  {
    topic: 'pages',
    kind: 'deliverable',
    regex: /\b(pages?|screens?|home\s*page|about\s*us|contact\s*page|landing\s*page|catalogue|catalog)\b/i,
  },
  {
    topic: 'features',
    kind: 'feature',
    regex: /\b(order(?:ing)?|payment|upi|checkout|cart|booking|appointment|login|form|whatsapp|chat|search|filter|notification|dashboard)\b/i,
  },
  {
    topic: 'design',
    kind: 'constraint',
    regex: /\b(design|modern|clean|simple|look|style|brand|logo|colou?r|font|theme|layout|ui|ux)\b/i,
  },
  {
    topic: 'content_assets',
    kind: 'responsibility',
    regex: /\b(content|text|copy|photos?|images?|pictures?|videos?|assets?|brochure)\b/i,
  },
  {
    topic: 'platform_hosting',
    kind: 'constraint',
    regex: /\b(host(?:ing)?|domain|vercel|wordpress|shopify|wix|aws|server|android|ios|web)\b/i,
  },
  {
    topic: 'audience',
    kind: 'other',
    regex: /\b(audience|customers?|users?|patients?|students?|families|buyers?|clients?|shoppers?)\b/i,
  },
  {
    topic: 'responsibilities',
    kind: 'responsibility',
    regex: /\b(approve|approval|review|provide|send|upload|manage|handle|responsible|owner)\b/i,
  },
  {
    topic: 'definition_of_done',
    kind: 'constraint',
    regex: /\b(done when|complete when|sign off|acceptance|live|working on mobile|tested)\b/i,
  },
  {
    topic: 'goal',
    kind: 'goal',
    regex: /\b(goal|aim|increase|grow|sell|get more|attract|convert|bookings?|leads?)\b/i,
  },
  {
    topic: 'deliverables',
    kind: 'deliverable',
    regex: /\b(website|web\s*site|site|app|application|store|shop|portal|redesign|build|create|develop|make)\b/i,
  },
];

// Splits text into sentences/lines while keeping exact start/end positions in original text.
function splitSentencesWithOffsets(text) {
  const segments = [];
  const regex = /[^.!?\n\r]+[.!?]?/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const leadingSpaces = raw.indexOf(trimmed);
    const start = match.index + leadingSpaces;
    const end = start + trimmed.length;
    segments.push({ text: trimmed, start, end });
  }

  return segments;
}

export function runBasicMode(sourceText, extraNotes = []) {
  const text = typeof sourceText === 'string' ? sourceText : '';
  const sentences = splitSentencesWithOffsets(text);
  const points = [];
  const coveredTopics = new Set();
  let counter = 1;

  for (const sent of sentences) {
    const vagueMatch = sent.text.match(VAGUE_REGEX);
    const dateMatch = sent.text.match(DATE_OR_TIME_REGEX);

    const matchedRules = [];
    for (const rule of TOPIC_RULES) {
      if (rule.regex.test(sent.text)) {
        matchedRules.push(rule);
      }
    }

    // Keep up to 2 most specific topic matches per sentence so output stays readable.
    const chosenRules = matchedRules.slice(0, 2);

    if (chosenRules.length === 0 && (vagueMatch || dateMatch)) {
      chosenRules.push({
        topic: dateMatch ? 'timeline' : 'design',
        kind: dateMatch ? 'date' : 'constraint',
      });
    }

    for (const rule of chosenRules) {
      const topicInfo = TOPIC_MAP[rule.topic];
      const checks = ['Created in Basic mode (no AI) — never auto-confirmed'];
      const reasons = [];

      if (vagueMatch) {
        checks.push(`Basic mode flagged vague wording ("${vagueMatch[1]}")`);
        reasons.push(`Contains vague wording ("${vagueMatch[1]}")`);
      }
      if (dateMatch && rule.topic === 'timeline') {
        checks.push('Basic mode flagged a timeline/date mention for manual check');
        reasons.push('Mentions a timeline or date that needs exact confirmation');
      }
      if (reasons.length === 0) {
        reasons.push('Matched by keyword rules in Basic mode; please verify manually.');
      }

      coveredTopics.add(rule.topic);
      points.push({
        id: `basic-pt-${counter++}`,
        topic: rule.topic,
        kind: rule.kind,
        statement: `Check client wording: "${sent.text}"`,
        status: 'unclear', // Strictly NEVER "confirmed"
        evidence: [
          {
            source: 'request',
            quote: sent.text,
            start: sent.start,
            end: sent.end,
          },
        ],
        reason: reasons.join('. '),
        question:
          vagueMatch
            ? `What specifically do you mean by "${vagueMatch[1]}" here?`
            : topicInfo?.defaultQuestion || `Could you confirm what you expect here?`,
        blocks: topicInfo?.defaultBlocks || 'scope',
        origin: 'ai',
        edited: false,
        checks,
      });
    }
  }

  // Add Missing cards for every uncovered topic out of the fixed 13 topics.
  for (const topic of TOPICS) {
    if (coveredTopics.has(topic.id)) continue;
    points.push({
      id: `basic-missing-${topic.id}`,
      topic: topic.id,
      kind: 'other',
      statement: `${topic.label} is not mentioned in the request.`,
      status: 'missing',
      evidence: [],
      reason: 'Not detected by keyword rules in Basic mode.',
      question: topic.defaultQuestion,
      blocks: topic.defaultBlocks,
      origin: 'ai',
      edited: false,
      checks: ['Added by code: topic not found in Basic mode'],
    });
  }

  const notes = [
    ...extraNotes,
    'Basic mode: AI is unavailable, please check every point.',
  ];

  return {
    points,
    rejected: [],
    projectType: 'Project request (Basic mode)',
    detectedLanguage: 'Unknown',
    mode: 'basic',
    provider: 'basic',
    checkedBy: 'rules-only',
    notes,
  };
}