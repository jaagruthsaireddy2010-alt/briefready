import { TOPICS } from './topics.js';

// Brief sections in the exact order required for the output brief.
export const BRIEF_SECTIONS = [
  { topic: 'goal', heading: 'Goal' },
  { topic: 'audience', heading: 'Audience' },
  { topic: 'deliverables', heading: 'Deliverables' },
  { topic: 'pages', heading: 'Pages' },
  { topic: 'features', heading: 'Features' },
  { topic: 'content_assets', heading: 'Content and assets' },
  { topic: 'design', heading: 'Design' },
  { topic: 'timeline', heading: 'Timeline' },
  { topic: 'budget', heading: 'Budget' },
  { topic: 'platform_hosting', heading: 'Platform' },
  { topic: 'responsibilities', heading: 'Responsibilities' },
  { topic: 'exclusions_support', heading: 'Out of scope' },
  { topic: 'definition_of_done', heading: 'Definition of done' },
];

// Marks user-added, user-edited, or user-approved points clearly so they are never shown as client-confirmed.
export function formatConfirmedText(point) {
  const base = (point.statement || '').trim();
  if (point.origin === 'user') {
    return `${base} (added by me)`;
  }
  if (point.approvedByUser) {
    return `${base} (approved by me, client has not confirmed)`;
  }
  if (point.edited) {
    return `${base} (edited by me, client has not confirmed)`;
  }
  return base;
}

function collectUniqueQuotes(points) {
  const seen = new Set();
  const quotes = [];

  for (const point of points) {
    const list = Array.isArray(point.evidence) ? point.evidence : [];
    for (const ev of list) {
      const q = (ev.quote || '').trim();
      if (!q) continue;
      const key = q.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      quotes.push(q);
    }
  }

  return quotes;
}

// Computes topic coverage dynamically from the 13 topics minus any marked not_applicable.
export function getReadinessStats(points) {
  const safePoints = Array.isArray(points) ? points : [];
  let applicableTopics = 0;
  let confirmedTopics = 0;

  for (const topic of TOPICS) {
    const topicPoints = safePoints.filter((p) => p.topic === topic.id);

    const isOnlyNotApplicable =
      topicPoints.length > 0 &&
      topicPoints.every((p) => p.status === 'not_applicable');

    if (isOnlyNotApplicable) {
      continue;
    }

    applicableTopics += 1;

    const hasConfirmed = topicPoints.some((p) => p.status === 'confirmed');
    const hasUnclear = topicPoints.some((p) => p.status === 'unclear');

    if (hasConfirmed && !hasUnclear) {
      confirmedTopics += 1;
    }
  }

  return {
    confirmedTopics,
    applicableTopics,
    totalTopics: TOPICS.length,
  };
}

// Builds structured brief sections purely in code (no extra AI call).
export function buildBriefSections(points) {
  const safePoints = Array.isArray(points) ? points : [];

  return BRIEF_SECTIONS.map((section) => {
    const topicPoints = safePoints.filter((p) => p.topic === section.topic);
    const confirmed = topicPoints.filter((p) => p.status === 'confirmed');
    const unclear = topicPoints.filter((p) => p.status === 'unclear');
    const notApplicable = topicPoints.filter((p) => p.status === 'not_applicable');
    const missing = topicPoints.filter((p) => p.status === 'missing');

    const unclearQuotes = collectUniqueQuotes(unclear);
    const quotedSuffix =
      unclearQuotes.length > 0
        ? ` (client wrote: ${unclearQuotes.map((q) => `"${q}"`).join(', ')})`
        : '';

    if (confirmed.length > 0) {
      const lines = confirmed.map(formatConfirmedText);
      if (unclear.length > 0) {
        lines.push(`Still to be confirmed${quotedSuffix}`);
      }
      return {
        topic: section.topic,
        heading: section.heading,
        state: 'confirmed',
        lines,
      };
    }

    if (notApplicable.length > 0 && unclear.length === 0 && missing.length === 0) {
      const reason = notApplicable[0].reason || notApplicable[0].statement;
      return {
        topic: section.topic,
        heading: section.heading,
        state: 'not_applicable',
        lines: [`Not applicable — ${reason}`],
      };
    }

    return {
      topic: section.topic,
      heading: section.heading,
      state: 'tbc',
      lines: [`To be confirmed${quotedSuffix}`],
    };
  });
}

// Builds the deliverables checklist from confirmed deliverables and features only.
export function buildChecklistItems(points) {
  const safePoints = Array.isArray(points) ? points : [];
  const items = [];
  const seen = new Set();

  for (const point of safePoints) {
    if (point.status !== 'confirmed') continue;
    if (point.kind === 'exclusion') continue;

    const isDeliverableOrFeature =
      point.kind === 'deliverable' ||
      point.kind === 'feature' ||
      point.topic === 'deliverables' ||
      point.topic === 'features';

    if (!isDeliverableOrFeature) continue;

    const text = formatConfirmedText(point);
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      id: point.id,
      text,
      kind: point.kind,
    });
  }

  return items;
}

// Builds clean Markdown text for "Copy brief" and "Download .md".
export function buildBriefMarkdown(points, projectType = '') {
  const sections = buildBriefSections(points);
  const checklist = buildChecklistItems(points);
  const title = projectType
    ? `# Project Brief: ${projectType}`
    : '# Project Brief';

  const out = [title, ''];

  for (const section of sections) {
    out.push(`## ${section.heading}`);
    if (section.lines.length === 1) {
      out.push(section.lines[0]);
    } else {
      for (const line of section.lines) {
        out.push(`- ${line}`);
      }
    }
    out.push('');
  }

  out.push('## Deliverables Checklist');
  if (checklist.length === 0) {
    out.push('To be confirmed (no confirmed deliverables or features yet).');
  } else {
    for (const item of checklist) {
      out.push(`- [ ] ${item.text}`);
    }
  }

  return out.join('\n').trim() + '\n';
}

// Formats selected questions into a short, polite WhatsApp or email message.
export function buildQuestionsMessage(questions, projectType = '') {
  const list = Array.isArray(questions)
    ? questions
        .map((q) => (typeof q === 'string' ? q : q?.question || '').trim())
        .filter(Boolean)
    : [];

  if (list.length === 0) {
    return '';
  }

  const projectLabel = projectType ? `for your ${projectType}` : 'for the project';
  const lines = [
    `Hi! Thanks for sharing the details ${projectLabel}. Before we get started, could you please confirm these quick points?`,
    '',
  ];

  list.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q}`);
  });

  lines.push('');
  lines.push('Once you reply, I will share the updated brief and timeline. Thanks!');

  return lines.join('\n');
}