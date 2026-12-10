/**
 * G2 — a step panel and its callouts are never split across pages. Callout
 * chips are rects inside the panel block, so the test verifies both the
 * structure (one block, on one page, carrying all six callouts) and the
 * geometry (every callout rect inside the panel rect).
 */
import { describe, expect, it } from 'vitest';
import { layoutDocument, pageSpec, type PlacedBlock, type RectMm } from '../src/index.js';
import { makeDoc } from './helpers.js';

const insideOf = (r: RectMm, outer: RectMm): boolean =>
  r.x >= outer.x - 0.011 &&
  r.y >= outer.y - 0.011 &&
  r.x + r.w <= outer.x + outer.w + 0.011 &&
  r.y + r.h <= outer.y + outer.h + 0.011;

describe('G2: callouts stay with their step', () => {
  const cases = [
    { format: 'A4', columns: 2 },
    { format: 'A5', columns: 3 },
    { format: 'Letter', columns: 3 },
  ] as const;

  for (const { format, columns } of cases) {
    it(`${format}, ${columns} columns: last step carries 6 callouts intact`, () => {
      const n = 7;
      const doc = makeDoc(n, { callouts: (i) => (i === n - 1 ? 6 : 0), warnings: true });
      const res = layoutDocument(doc, 'en', pageSpec(format), { columns });

      expect(res.violations).toEqual([]);

      const lastId = `S${n}`;
      const pagesWithStep = res.pages.filter((p) =>
        p.blocks.some((b) => b.kind === 'step' && b.stepId === lastId),
      );
      expect(pagesWithStep).toHaveLength(1);

      const page = pagesWithStep[0]!;
      const block = page.blocks.find(
        (b): b is Extract<PlacedBlock, { kind: 'step' }> => b.kind === 'step' && b.stepId === lastId,
      )!;
      expect(block.calloutRects).toHaveLength(6);
      for (const c of block.calloutRects) {
        expect(insideOf(c, block.rect)).toBe(true);
      }
      // The number chip travels with the panel on the same page.
      expect(
        page.blocks.some((b) => b.kind === 'stepNumber' && b.stepId === lastId),
      ).toBe(true);
    });
  }
});
