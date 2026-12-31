import { describe, it, expect } from 'vitest';
import {
  normalizeWithMap,
  findAllQuoteMatches,
  getSentenceAt,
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