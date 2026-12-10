/**
 * Caption overflow — an extreme caption must produce either a taller panel
 * (the figure shrinking no lower than its minimum width) or an
 * `unplaceable` violation. Never an overlapping or escaping rect: when the
 * engine reports `unplaceable`, the geometry audit stays clean of
 * 'overflow'.
 */
import { describe, expect, it } from 'vitest';
import { layoutDocument, pageSpec, type PlacedBlock } from '../src/index.js';
import { makeDoc } from './helpers.js';

type StepBlock = Extract<PlacedBlock, { kind: 'step' }>;

const LONG_2K = 'fastener torque sequence detail panel bracket dowel washer '.repeat(34).trim(); // ~2040 chars
const LONG_20K = 'anchor bolt washer channel bracket rail insert socket spacer '.repeat(330).trim(); // ~20460 chars

describe('caption overflow handling', () => {
  it('a 2000-char caption on A4 yields a taller panel or unplaceable — never overflow', () => {
    const doc = makeDoc(6, { caption: (i) => (i === 2 ? LONG_2K : 'Short caption.') });
    const res = layoutDocument(doc, 'en', pageSpec('A4'), { columns: 2 });

    expect(res.violations.every((v) => v.kind === 'unplaceable')).toBe(true);
    expect(res.violations.some((v) => v.kind === 'overflow')).toBe(false);

    const blocks = res.pages.flatMap((p) => p.blocks.filter((b): b is StepBlock => b.kind === 'step'));
    const big = blocks.find((b) => b.stepId === 'S3');
    if (res.violations.length === 0) {
      // Placed: the panel grew to hold the caption.
      expect(big).toBeDefined();
      const normal = blocks.find((b) => b.stepId === 'S1')!;
      expect(big!.rect.h).toBeGreaterThan(normal.rect.h);
      expect(big!.caption).toBeDefined();
      expect(big!.caption!.h).toBeGreaterThan(normal.caption!.h);
    } else {
      // Rejected: the step is absent, not corrupted.
      expect(big).toBeUndefined();
      expect(res.violations.some((v) => v.blockRef === 'step:S3')).toBe(true);
    }
    for (const fill of res.stats.fillRatios) expect(fill).toBeLessThanOrEqual(1);
  });

  it('a 20000-char caption on A5 is unplaceable and the audit stays clean', () => {
    const doc = makeDoc(6, { caption: (i) => (i === 2 ? LONG_20K : 'Short caption.') });
    const res = layoutDocument(doc, 'en', pageSpec('A5'), { columns: 2 });

    expect(res.violations.length).toBeGreaterThan(0);
    expect(res.violations.every((v) => v.kind === 'unplaceable')).toBe(true);
    expect(res.violations.some((v) => v.kind === 'overflow')).toBe(false);
    expect(res.violations.some((v) => v.blockRef === 'step:S3')).toBe(true);

    // The other five steps still lay out, uncorrupted.
    const placed = res.pages.flatMap((p) => p.blocks.filter((b) => b.kind === 'step'));
    expect(placed).toHaveLength(5);
    expect(placed.some((b) => b.kind === 'step' && b.stepId === 'S3')).toBe(false);
    for (const fill of res.stats.fillRatios) expect(fill).toBeLessThanOrEqual(1);
  });
});
