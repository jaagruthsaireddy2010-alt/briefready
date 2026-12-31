import { TOPICS, TOPIC_MAP } from './topics.js';

// Blocker ranking is computed purely in code (fixes W5).
// Score order: scope (3) > deadline (2) > delivery (1) > none (0).
// Tie-breakers: conflicts first, then unclear, then missing, then fixed topic order.

export const BLOCKER_SCORE = {
  scope: 3,
  deadline: 2,
  delivery: 1,
  none: 0,
};

export const BLOCKER_LABELS = {
  scope: 'Blocks scope',
  deadline: 'Blocks deadline',
  delivery: 'Blocks delivery',
  none: 'Can clarify later',
};

const TOPIC_ORDER = Object.fromEntries(TOPICS.map((t, index) => [t.id, index]));

export function getBlockerScore(blocks) {
  return BLOCKER_SCORE[blocks] ?? 0;
}

export function getBlockerLabel(blocks) {
  return BLOCKER_LABELS[blocks] || BLOCKER_LABELS.none;
}

function getStatusPriority(point) {
  if (point.isConflict) return 3;
  if (point.status === 'unclear') return 2;
  if (point.status === 'missing') return 1;
  return 0;
}

export function rankQuestions(points) {
  if (!Array.isArray(points)) {
    return { all: [], askNow: [], canWait: [] };
  }

  const candidates = points.filter(
    (p) => p && (p.status === 'unclear' || p.status === 'missing')
  );

  const items = candidates.map((point) => {
    const topicInfo = TOPIC_MAP[point.topic];
    const blocks =
      BLOCKER_SCORE[point.blocks] !== undefined
        ? point.blocks
        : topicInfo?.defaultBlocks || 'none';

    const questionText =
      (point.question && point.question.trim()) ||
      topicInfo?.defaultQuestion ||
      `Could you clarify: "${point.statement}"?`;

    return {
      id: point.id,
      pointId: point.id,
      topic: point.topic,
      topicLabel: topicInfo?.label || point.topic,
      statement: point.statement,
      status: point.status,
      isConflict: Boolean(point.isConflict),
      blocks,
      blockerLabel: getBlockerLabel(blocks),
      score: getBlockerScore(blocks),
      question: questionText,
    };
  });

  items.sort((a, b) => {
    // 1. Higher blocker score first
    if (b.score !== a.score) return b.score - a.score;

    // 2. Conflicts first, then unclear, then missing
    const priorityDiff = getStatusPriority(b) - getStatusPriority(a);
    if (priorityDiff !== 0) return priorityDiff;

    // 3. Fixed topic order
    const orderA = TOPIC_ORDER[a.topic] ?? 999;
    const orderB = TOPIC_ORDER[b.topic] ?? 999;
    return orderA - orderB;
  });

  return {
    all: items,
    askNow: items.slice(0, 5),
    canWait: items.slice(5),
  };
}