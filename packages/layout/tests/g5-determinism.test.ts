/**
 * G5 — identical input yields an identical LayoutResult (same pages, same
 * deterministicHash), and a changed document changes the hash.
 */
import { describe, expect, it } from 'vitest';
import { layoutDocument, pageSpec } from '../src/index.js';
import { makeDoc } from './helpers.js';

describe('G5: determinism', () => {
  it('two runs over equal input produce identical results', () => {
    const a = layoutDocument(makeDoc(9, { warnings: true }), 'en', pageSpec('A4'), { columns: 2 });
    const b = layoutDocument(makeDoc(9, { warnings: true }), 'en', pageSpec('A4'), { columns: 2 });
    expect(b.stats.deterministicHash).toBe(a.stats.deterministicHash);
    expect(b.pages).toEqual(a.pages);
    expect(b.stats).toEqual(a.stats);
  });

  it('adding a step changes the hash', () => {
    const a = layoutDocument(makeDoc(9, { warnings: true }), 'en', pageSpec('A4'), { columns: 2 });
    const c = layoutDocument(makeDoc(10, { warnings: true }), 'en', pageSpec('A4'), { columns: 2 });
    expect(c.stats.deterministicHash).not.toBe(a.stats.deterministicHash);
  });

  it('language and page spec are reflected, not mutated', () => {
    const doc = makeDoc(5);
    const spec = pageSpec('Letter');
    const before = JSON.stringify(doc);
    const res = layoutDocument(doc, 'en', spec, { columns: 2 });
    expect(JSON.stringify(doc)).toBe(before); // input untouched
    expect(res.doc.id).toBe(doc.id);
    expect(res.page).toEqual(spec);
  });
});
