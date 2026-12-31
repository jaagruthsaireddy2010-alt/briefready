import { describe, it, expect } from 'vitest';
import {
  verifyPoint,
  verifyAnalysis,
  applySecondOpinion,
} from '../shared/verify.js';
import { runBasicMode } from '../shared/basicMode.js';
import { checkRateLimit } from '../server/rateLimit.js';
import { TOPICS } from '../shared/topics.js';

describe('Verification pipeline (V1 to V6)', () => {
  it('V1: rejects a point whose quote does not exist in the source', () => {
    const source = 'Build a modern website for my bakery quickly.';
    const res = verifyPoint(
      {
        topic: 'budget',
        kind: 'constraint',
        statement: 'Budget is 50000',
        status: 'confirmed',
        quotes: ['budget 50000'],
        reason: '',
        question: '',
        blocks: 'scope',
      },
      source
    );

    expect(res.accepted).toBe(false);
    expect(res.rejected.reason).toContain('not supported');
  });

  it('V1: disambiguates a repeated phrase using sentence context', () => {
    const source = 'The homepage should be simple. Checkout must be simple and smooth.';
    const res = verifyPoint(
      {
        topic: 'features',
        kind: 'feature',
        statement: 'Checkout flow should be smooth',
        status: 'unclear',
        quotes: ['simple'],
        reason: 'vague',
        question: 'What does simple mean?',
        blocks: 'scope',
      },
      source
    );

    expect(res.accepted).toBe(true);
    expect(res.point.evidence).toHaveLength(1);
    expect(res.point.evidence[0].start).toBeGreaterThan(25);
  });

  it('V2: downgrades when statement invents a number or date not in quotes', () => {
    const source = 'Build a website for my bakery.';
    const res = verifyPoint(
      {
        topic: 'pages',
        kind: 'deliverable',
        statement: 'Website will have 5 pages',
        status: 'confirmed',
        quotes: ['website for my bakery'],
        reason: '',
        question: '',
        blocks: 'scope',
      },
      source
    );

    expect(res.accepted).toBe(true);
    expect(res.point.status).toBe('unclear');
    expect(res.point.checks.some((c) => c.includes('V2'))).toBe(true);
  });

  it('V2: treats number words one..twelve as equal to digits 1..12', () => {
    const source = 'We need five pages for our bakery website.';
    const res = verifyPoint(
      {
        topic: 'pages',
        kind: 'deliverable',
        statement: 'Website will have 5 pages',
        status: 'confirmed',
        quotes: ['five pages'],
        reason: '',
        question: '',
        blocks: 'scope',
      },
      source
    );

    expect(res.accepted).toBe(true);
    expect(res.point.status).toBe('confirmed');
  });

  it('V3: downgrades vague words like modern, quickly, and like <brand>', () => {
    const source = 'Build a modern website like Airbnb quickly.';

    const modernRes = verifyPoint(
      {
        topic: 'design',
        kind: 'constraint',
        statement: 'Website should look modern',
        status: 'confirmed',
        quotes: ['modern website'],
        reason: '',
        question: '',
        blocks: 'delivery',
      },
      source
    );
    expect(modernRes.point.status).toBe('unclear');
    expect(modernRes.point.checks.some((c) => c.includes('V3'))).toBe(true);

    const brandRes = verifyPoint(
      {
        topic: 'design',
        kind: 'constraint',
        statement: 'Design should be like Airbnb',
        status: 'confirmed',
        quotes: ['like Airbnb'],
        reason: '',
        question: '',
        blocks: 'delivery',
      },
      source
    );
    expect(brandRes.point.status).toBe('unclear');
  });

  it('V3: does NOT flag "fast food" as vague speed wording', () => {
    const source = 'Build a website for my fast food shop.';
    const res = verifyPoint(
      {
        topic: 'deliverables',
        kind: 'deliverable',
        statement: 'Build a website for the fast food shop',
        status: 'confirmed',
        quotes: ['website for my fast food shop'],
        reason: '',
        question: '',
        blocks: 'scope',
      },
      source
    );

    expect(res.accepted).toBe(true);
    expect(res.point.status).toBe('confirmed');
  });

  it('V4: downgrades negated sentence when kind is not exclusion (T3)', () => {
    const source = "We don't need a blog. Online payment maybe later.";

    const wrongKind = verifyPoint(
      {
        topic: 'features',
        kind: 'feature',
        statement: 'Include a blog',
        status: 'confirmed',
        quotes: ['a blog'],
        reason: '',
        question: '',
        blocks: 'scope',
      },
      source
    );
    expect(wrongKind.point.status).toBe('unclear');
    expect(wrongKind.point.checks.some((c) => c.includes('V4'))).toBe(true);

    const exclusionKind = verifyPoint(
      {
        topic: 'exclusions_support',
        kind: 'exclusion',
        statement: 'Do not include a blog',
        status: 'confirmed',
        quotes: ["We don't need a blog"],
        reason: '',
        question: '',
        blocks: 'none',
      },
      source
    );
    expect(exclusionKind.point.status).toBe('confirmed');
  });

  it('V4: catches Hinglish negation like "blog nahi chahiye"', () => {
    const source = 'Website bana do. Humein blog nahi chahiye.';
    const res = verifyPoint(
      {
        topic: 'features',
        kind: 'feature',
        statement: 'Include a blog',
        status: 'confirmed',
        quotes: ['blog'],
        reason: '',
        question: '',
        blocks: 'scope',
      },
      source
    );

    expect(res.accepted).toBe(true);
    expect(res.point.status).toBe('unclear');
    expect(res.point.checks.some((c) => c.includes('V4'))).toBe(true);
  });

  it('V5: downgrades hedging words like maybe and later (T3)', () => {
    const source = "We don't need a blog. Online payment maybe later.";

    const res = verifyPoint(
      {
        topic: 'features',
        kind: 'feature',
        statement: 'Online payment feature',
        status: 'confirmed',
        quotes: ['Online payment'],
        reason: '',
        question: '',
        blocks: 'scope',
      },
      source
    );

    expect(res.point.status).toBe('unclear');
    expect(res.point.checks.some((c) => c.includes('V5'))).toBe(true);
  });

  it('V6: second opinion can downgrade confirmed points but never upgrade unclear points', () => {
    const points = [
      {
        id: 'p1',
        topic: 'features',
        status: 'confirmed',
        statement: 'Add live chat',
        reason: '',
        question: '',
        checks: [],
      },
      {
        id: 'p2',
        topic: 'design',
        status: 'unclear',
        statement: 'Modern look',
        reason: 'vague',
        question: 'What does modern mean?',
        checks: [],
      },
    ];

    const updated = applySecondOpinion(points, [
      { id: 'p1', supported: false, reason: 'Quote only mentions contact form' },
      { id: 'p2', supported: true, reason: 'Matches quote' },
    ]);

    expect(updated[0].status).toBe('unclear');
    expect(updated[0].checks.some((c) => c.includes('V6'))).toBe(true);
    expect(updated[1].status).toBe('unclear');
  });

  it('creates missing and not_applicable points across all 13 fixed topics (W2, W3)', () => {
    const source = 'Build a website for my bakery with online ordering.';
    const aiOutput = {
      projectType: 'bakery website',
      detectedLanguage: 'English',
      points: [
        {
          topic: 'deliverables',
          kind: 'deliverable',
          statement: 'Build a bakery website',
          status: 'confirmed',
          quotes: ['website for my bakery'],
          reason: '',
          question: '',
          blocks: 'scope',
        },
      ],
      coverage: [
        {
          topic: 'platform_hosting',
          applicable: false,
          whyNotApplicable: 'Only design files needed',
          question: '',
          blocks: 'none',
        },
      ],
    };

    const result = verifyAnalysis(aiOutput, source);
    expect(result.points).toHaveLength(TOPICS.length);
    expect(result.points.find((p) => p.topic === 'deliverables').status).toBe('confirmed');
    expect(result.points.find((p) => p.topic === 'platform_hosting').status).toBe('not_applicable');
    expect(result.points.find((p) => p.topic === 'budget').status).toBe('missing');
  });
});

describe('Basic mode fallback and rate limiter (W9, W12)', () => {
  it('Basic mode NEVER marks any point confirmed and quotes exact offsets', () => {
    const source = 'Build a modern website for my bakery quickly. Launch by 15 February.';
    const result = runBasicMode(source);

    expect(result.mode).toBe('basic');
    expect(result.points.some((p) => p.status === 'confirmed')).toBe(false);
    expect(result.points.some((p) => p.status === 'unclear')).toBe(true);
    expect(result.points.some((p) => p.status === 'missing')).toBe(true);

    const withQuote = result.points.find((p) => p.evidence.length > 0);
    expect(source.slice(withQuote.evidence[0].start, withQuote.evidence[0].end)).toBe(
      withQuote.evidence[0].quote
    );
  });

  it('Rate limiter allows 10 requests per minute and blocks the 11th', () => {
    const fakeReq = { headers: { 'x-forwarded-for': '203.0.113.55' } };
    const start = 1700000000000;

    for (let i = 0; i < 10; i++) {
      expect(checkRateLimit(fakeReq, start + i * 1000).allowed).toBe(true);
    }

    const eleventh = checkRateLimit(fakeReq, start + 15000);
    expect(eleventh.allowed).toBe(false);
    expect(eleventh.retryAfterSeconds).toBeGreaterThan(0);
  });
});