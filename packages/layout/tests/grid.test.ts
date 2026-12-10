/**
 * The conformance grid: {A4, A5, Letter} x portrait x columns {2, 3} x
 * steps {6, 25, 60} must lay out with zero violations, at least one page,
 * and fill ratios within [0, 1].
 */
import { describe, expect, it } from 'vitest';
import { layoutDocument, pageSpec } from '../src/index.js';
import { makeDoc } from './helpers.js';

const FORMATS = ['A4', 'A5', 'Letter'] as const;
const COLUMNS = [2, 3] as const;
const STEPS = [6, 25, 60] as const;

describe('layout conformance grid', () => {
  for (const format of FORMATS) {
    for (const columns of COLUMNS) {
      for (const n of STEPS) {
        it(`${format} portrait, ${columns} columns, ${n} steps`, () => {
          const doc = makeDoc(n, { warnings: true });
          const res = layoutDocument(doc, 'en', pageSpec(format), { columns });

          expect(res.violations).toEqual([]);
          expect(res.stats.pageCount).toBeGreaterThan(0);
          expect(res.pages).toHaveLength(res.stats.pageCount);
          expect(res.stats.fillRatios).toHaveLength(res.stats.pageCount);
          for (const fill of res.stats.fillRatios) {
            expect(fill).toBeGreaterThanOrEqual(0);
            expect(fill).toBeLessThanOrEqual(1);
          }

          // Every step is placed exactly once, with its chip and page number.
          const placedIds = res.pages.flatMap((p) =>
            p.blocks.filter((b) => b.kind === 'step').map((b) => (b.kind === 'step' ? b.stepId : '')),
          );
          expect([...placedIds].sort()).toEqual(doc.steps.map((s) => s.id).sort());
          for (const p of res.pages) {
            expect(p.blocks.some((b) => b.kind === 'pageNumber')).toBe(true);
          }

          expect(res.stats.deterministicHash).toMatch(/^[0-9a-f]{8}$/);
        });
      }
    }
  }
});
