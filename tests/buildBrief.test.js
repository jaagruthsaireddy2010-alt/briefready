import { describe, it, expect } from 'vitest';
import {
  buildBriefSections,
  buildChecklistItems,
  buildBriefMarkdown,
  buildQuestionsMessage,
  getReadinessStats,
} from '../shared/buildBrief.js';

describe('buildBrief helpers', () => {
  const samplePoints = [
    {
      id: 'p1',
      topic: 'deliverables',
      kind: 'deliverable',
      statement: 'Build a bakery website',
      status: 'confirmed',
      evidence: [{ source: 'request', quote: 'website for my bakery', start: 15, end: 36 }],
      origin: 'ai',
      edited: false,
    },
    {
      id: 'p2',
      topic: 'features',
      kind: 'feature',
      statement: 'Online ordering',
      status: 'confirmed',
      evidence: [{ source: 'request', quote: 'online ordering', start: 50, end: 65 }],
      origin: 'ai',
      edited: false,
    },
    {
      id: 'p3',
      topic: 'design',
      kind: 'constraint',
      statement: 'Modern look',
      status: 'unclear',
      evidence: [{ source: 'request', quote: 'modern', start: 8, end: 14 }],
      origin: 'ai',
      edited: false,
    },
    {
      id: 'p4',
      topic: 'budget',
      kind: 'constraint',
      statement: 'Budget around 25000 INR',
      status: 'confirmed',
      evidence: [],
      origin: 'user',
      edited: false,
    },
    {
      id: 'p5',
      topic: 'timeline',
      kind: 'date',
      statement: 'Launch in 2 weeks',
      status: 'confirmed',
      evidence: [{ source: 'request', quote: 'quickly', start: 37, end: 44 }],
      origin: 'ai',
      edited: false,
      approvedByUser: true,
    },
    {
      id: 'p6',
      topic: 'exclusions_support',
      kind: 'exclusion',
      statement: 'No blog needed',
      status: 'confirmed',
      evidence: [{ source: 'request', quote: 'no blog', start: 70, end: 77 }],
      origin: 'ai',
      edited: false,
    },
    {
      id: 'p7',
      topic: 'platform_hosting',
      kind: 'other',
      statement: 'Not needed for design-only scope',
      status: 'not_applicable',
      reason: 'Client already handles hosting',
      evidence: [],
      origin: 'ai',
      edited: false,
    },
  ];

  it('puts only confirmed items in the brief and marks user-added and user-approved honestly', () => {
    const sections = buildBriefSections(samplePoints);

    const deliverables = sections.find((s) => s.topic === 'deliverables');
    expect(deliverables.lines).toEqual(['Build a bakery website']);

    const design = sections.find((s) => s.topic === 'design');
    expect(design.lines[0]).toBe('To be confirmed (client wrote: "modern")');

    const budget = sections.find((s) => s.topic === 'budget');
    expect(budget.lines[0]).toBe('Budget around 25000 INR (added by me)');

    const timeline = sections.find((s) => s.topic === 'timeline');
    expect(timeline.lines[0]).toBe(
      'Launch in 2 weeks (approved by me, client has not confirmed)'
    );

    const platform = sections.find((s) => s.topic === 'platform_hosting');
    expect(platform.lines[0]).toContain('Not applicable');
  });

  it('builds checklist from confirmed deliverables and features only, excluding exclusions', () => {
    const checklist = buildChecklistItems(samplePoints);
    expect(checklist.map((i) => i.text)).toEqual([
      'Build a bakery website',
      'Online ordering',
    ]);
  });

  it('generates clean Markdown brief and polite questions message', () => {
    const md = buildBriefMarkdown(samplePoints, 'Bakery Website');
    expect(md).toContain('# Project Brief: Bakery Website');
    expect(md).toContain('## Deliverables Checklist');
    expect(md).toContain('- [ ] Build a bakery website');

    const msg = buildQuestionsMessage(
      [{ question: 'What does "modern" look like to you?' }, 'What is your target launch date?'],
      'Bakery Website'
    );
    expect(msg).toContain('1. What does "modern" look like to you?');
    expect(msg).toContain('2. What is your target launch date?');
  });

  it('computes readiness stats across applicable topics dynamically', () => {
    const stats = getReadinessStats(samplePoints);
    expect(stats.totalTopics).toBe(13);
    expect(stats.applicableTopics).toBe(12);
    expect(stats.confirmedTopics).toBe(5);
  });
});