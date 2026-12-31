import { describe, it, expect } from 'vitest';
import { rankQuestions, getBlockerLabel } from '../shared/rank.js';

describe('rankQuestions (Improvement 3: Blocker ranking)', () => {
  it('orders scope (3) > deadline (2) > delivery (1) > none (0)', () => {
    const points = [
      { id: '1', topic: 'exclusions_support', status: 'missing', blocks: 'none', question: 'Support?' },
      { id: '2', topic: 'design', status: 'missing', blocks: 'delivery', question: 'Colours?' },
      { id: '3', topic: 'timeline', status: 'missing', blocks: 'deadline', question: 'Deadline?' },
      { id: '4', topic: 'budget', status: 'missing', blocks: 'scope', question: 'Budget?' },
    ];

    const ranked = rankQuestions(points);
    expect(ranked.all.map((q) => q.id)).toEqual(['4', '3', '2', '1']);
    expect(ranked.all[0].blockerLabel).toBe('Blocks scope');
    expect(ranked.all[1].blockerLabel).toBe('Blocks deadline');
  });

  it('breaks ties by conflict first, then unclear, then missing, then topic order', () => {
    const points = [
      { id: 'missing-goal', topic: 'goal', status: 'missing', blocks: 'scope', question: 'Goal?' },
      { id: 'unclear-budget', topic: 'budget', status: 'unclear', blocks: 'scope', question: 'Budget?' },
      { id: 'unclear-pages', topic: 'pages', status: 'unclear', blocks: 'scope', question: 'Pages?' },
      { id: 'conflict-pages', topic: 'pages', status: 'unclear', isConflict: true, blocks: 'scope', question: '1 or 5 pages?' },
    ];

    const ranked = rankQuestions(points);
    expect(ranked.all.map((q) => q.id)).toEqual([
      'conflict-pages',
      'unclear-pages',
      'unclear-budget',
      'missing-goal',
    ]);
  });

  it('puts top 5 in askNow and the rest in canWait, skipping confirmed and not_applicable', () => {
    const points = [
      { id: 'c1', topic: 'goal', status: 'confirmed', blocks: 'scope', question: '' },
      { id: 'na1', topic: 'platform_hosting', status: 'not_applicable', blocks: 'none', question: '' },
      { id: 'q1', topic: 'goal', status: 'missing', blocks: 'scope', question: 'Q1?' },
      { id: 'q2', topic: 'audience', status: 'missing', blocks: 'scope', question: 'Q2?' },
      { id: 'q3', topic: 'deliverables', status: 'missing', blocks: 'scope', question: 'Q3?' },
      { id: 'q4', topic: 'pages', status: 'missing', blocks: 'scope', question: 'Q4?' },
      { id: 'q5', topic: 'features', status: 'missing', blocks: 'scope', question: 'Q5?' },
      { id: 'q6', topic: 'timeline', status: 'missing', blocks: 'deadline', question: 'Q6?' },
      { id: 'q7', topic: 'design', status: 'missing', blocks: 'delivery', question: 'Q7?' },
    ];

    const ranked = rankQuestions(points);
    expect(ranked.all).toHaveLength(7);
    expect(ranked.askNow).toHaveLength(5);
    expect(ranked.canWait).toHaveLength(2);
    expect(ranked.canWait.map((q) => q.id)).toEqual(['q6', 'q7']);
    expect(getBlockerLabel('delivery')).toBe('Blocks delivery');
  });
});