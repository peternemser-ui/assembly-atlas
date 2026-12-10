/**
 * Unit tests for DOM-free text measurement: wrapping, script strategies,
 * expansion budgets, and the width upper bound that G1 leans on.
 */
import { describe, expect, it } from 'vitest';
import { CAPTION_FONT_MM, advanceMm, measureText } from '../src/index.js';

describe('measureText', () => {
  it('returns zeros for empty or whitespace text', () => {
    expect(measureText('', 'latin', CAPTION_FONT_MM, 50)).toEqual({ lines: 0, widthMm: 0, heightMm: 0 });
    expect(measureText('   ', 'latin', CAPTION_FONT_MM, 50)).toEqual({ lines: 0, widthMm: 0, heightMm: 0 });
  });

  it('never reports a width beyond the column', () => {
    const texts = [
      'Attach the side panel to the rail using four bolts.',
      'word '.repeat(200),
      'averylongunbrokenidentifierthatneedshardbreaking'.repeat(4),
    ];
    for (const t of texts) {
      for (const max of [20, 38, 84.5]) {
        const m = measureText(t, 'latin', CAPTION_FONT_MM, max);
        expect(m.widthMm).toBeLessThanOrEqual(max + 1e-9);
        expect(m.lines).toBeGreaterThan(0);
        expect(m.heightMm).toBeGreaterThan(0);
      }
    }
  });

  it('wraps cjk by character', () => {
    const adv = advanceMm('cjk', CAPTION_FONT_MM); // 1.0 em * 2.8 * 1.1 = 3.08
    const text = '组装前请仔细阅读说明书'; // 11 characters, no spaces
    const maxWidth = 20; // floor(20 / 3.08) = 6 chars per line
    const m = measureText(text, 'cjk', CAPTION_FONT_MM, maxWidth);
    expect(m.lines).toBe(Math.ceil(11 / Math.floor(maxWidth / adv)));
    expect(m.widthMm).toBeLessThanOrEqual(maxWidth);
  });

  it('word-wraps arabic (no character breaking of short words)', () => {
    const m = measureText('ثبت اللوح الجانبي بالمسامير الأربعة', 'arabic', CAPTION_FONT_MM, 40);
    expect(m.lines).toBeGreaterThanOrEqual(1);
    expect(m.widthMm).toBeLessThanOrEqual(40);
  });

  it('hard-breaks a single word wider than the column', () => {
    const m = measureText('abcdefghijklmnopqrstuvwxyz', 'latin', CAPTION_FONT_MM, 10);
    expect(m.lines).toBeGreaterThan(1);
    expect(m.widthMm).toBeLessThanOrEqual(10);
  });

  it('expansion inflates measurement monotonically', () => {
    const text = 'Attach the side panel to the rail using four bolts, then tighten.';
    const base = measureText(text, 'latin', CAPTION_FONT_MM, 60);
    const expanded = measureText(text, 'latin', CAPTION_FONT_MM, 60, 1.35);
    expect(expanded.heightMm).toBeGreaterThanOrEqual(base.heightMm);
    expect(expanded.lines).toBeGreaterThanOrEqual(base.lines);
    const shrunk = measureText(text, 'latin', CAPTION_FONT_MM, 60, 0.6);
    expect(shrunk.lines).toBeLessThanOrEqual(base.lines);
  });

  it('is deterministic', () => {
    const a = measureText('repeatable measurement of the same string', 'cyrillic', 3.2, 45, 1.15);
    const b = measureText('repeatable measurement of the same string', 'cyrillic', 3.2, 45, 1.15);
    expect(b).toEqual(a);
  });
});
