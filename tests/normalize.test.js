import { describe, it, expect } from 'vitest';
import {
  normalizeWithMap,
  findAllQuoteMatches,
  getSentenceAt,
  buildHighlightSegments,
} from '../shared/normalize.js';

describe('normalizeWithMap and findAllQuoteMatches', () => {
  it('matches quotes despite smart quotes, uppercase, and extra spaces', () => {
    const source = 'Build   a  \u201CModern\u201D\nWebsite for my bakery.';
    const quote = 'a "modern" website';

    const matches = findAllQuoteMatches(source, quote);
    expect(matches).toHaveLength(1);
    expect(source.slice(matches[0].start, matches[0].end)).toBe(
      'a  \u201CModern\u201D\nWebsite'
    );
  });

  it('finds every occurrence of a repeated phrase', () => {
    const source = 'Need a fast homepage. Also need a fast checkout.';
    const matches = findAllQuoteMatches(source, 'fast');

    expect(matches).toHaveLength(2);
    expect(matches[0].quote).toBe('fast');
    expect(matches[1].quote).toBe('fast');
    expect(matches[0].start).not.toBe(matches[1].start);
  });

  it('returns empty array when quote does not exist', () => {
    const source = 'Build a bakery website.';
    const matches = findAllQuoteMatches(source, 'mobile app');
    expect(matches).toEqual([]);
  });

  it('handles empty text safely', () => {
    expect(normalizeWithMap('')).toEqual({
      normalized: '',
      startMap: [],
      endMap: [],
    });
  });

  it('extracts the exact sentence containing a match', () => {
    const source = "We want a bakery site. We don't need a blog. Online payment maybe later.";
    const matches = findAllQuoteMatches(source, 'a blog');
    const sentence = getSentenceAt(source, matches[0].start, matches[0].end);
    expect(sentence).toBe("We don't need a blog.");
  });
});

describe('buildHighlightSegments (Proof highlighting)', () => {
  it('returns one plain segment when there are no spans', () => {
    const segments = buildHighlightSegments('Hello bakery', []);
    expect(segments).toHaveLength(1);
    expect(segments[0].text).toBe('Hello bakery');
    expect(segments[0].pointIds).toEqual([]);
  });

  it('splits overlapping ranges cleanly without dropping or duplicating characters', () => {
    const source = 'Build a modern website for my bakery.';
    // "modern website" = 8..22 (unclear), "website for my bakery" = 15..36 (confirmed)
    const segments = buildHighlightSegments(source, [
      { start: 8, end: 22, pointId: 'pt-unclear', status: 'unclear' },
      { start: 15, end: 36, pointId: 'pt-confirmed', status: 'confirmed' },
    ]);

    expect(segments.map((s) => s.text).join('')).toBe(source);

    const overlap = segments.find((s) => s.text === 'website');
    expect(overlap).toBeDefined();
    expect(overlap.pointIds).toEqual(['pt-unclear', 'pt-confirmed']);
    expect(overlap.defaultStatus).toBe('unclear');
  });

  it('ignores invalid ranges and clamps out-of-bounds indices safely', () => {
    const source = 'Need online ordering.';
    const segments = buildHighlightSegments(source, [
      { start: -5, end: 4, pointId: 'pt-1', status: 'confirmed' },
      { start: 10, end: 5, pointId: 'pt-bad', status: 'unclear' },
    ]);

    expect(segments.map((s) => s.text).join('')).toBe(source);
    expect(segments[0].text).toBe('Need');
    expect(segments[0].pointIds).toEqual(['pt-1']);
  });
});