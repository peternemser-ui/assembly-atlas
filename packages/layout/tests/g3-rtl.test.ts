/**
 * G3 + RTL — an Arabic layout mirrors the English layout's x-coordinates
 * about the page (w - x - blockW symmetry, within 0.5 mm) and still passes
 * the independent reading-order audit.
 *
 * The mirror comparison uses a wordless document (no captions) so text
 * expansion cannot change panel heights between the two languages; a second
 * case runs the full furniture path and asserts a clean audit.
 */
import { describe, expect, it } from 'vitest';
import { layoutDocument, pageSpec, type PlacedBlock } from '../src/index.js';
import { makeDoc } from './helpers.js';

type StepBlock = Extract<PlacedBlock, { kind: 'step' }>;

describe('G3: RTL mirroring', () => {
  it('mirrors x-coordinates of every step block within 0.5 mm', () => {
    const doc = makeDoc(12, { caption: () => undefined, languages: ['en', 'ar'] });
    const spec = pageSpec('A4');
    const opts = { columns: 3, cover: false, inventory: false };
    const en = layoutDocument(doc, 'en', spec, opts);
    const ar = layoutDocument(doc, 'ar', spec, opts);

    expect(en.violations).toEqual([]);
    expect(ar.violations).toEqual([]);
    expect(en.dir).toBe('ltr');
    expect(ar.dir).toBe('rtl');
    expect(ar.pages).toHaveLength(en.pages.length);

    const w = spec.widthMm;
    for (let p = 0; p < en.pages.length; p++) {
      const enSteps = new Map(
        en.pages[p]!.blocks.filter((b): b is StepBlock => b.kind === 'step').map((b) => [b.stepId, b]),
      );
      const arSteps = ar.pages[p]!.blocks.filter((b): b is StepBlock => b.kind === 'step');
      expect(arSteps.length).toBe(enSteps.size);
      for (const a of arSteps) {
        const e = enSteps.get(a.stepId)!;
        expect(e).toBeDefined();
        expect(Math.abs(a.rect.w - e.rect.w)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(a.rect.x - (w - e.rect.x - e.rect.w))).toBeLessThanOrEqual(0.5);
        expect(Math.abs(a.figure.x - (w - e.figure.x - e.figure.w))).toBeLessThanOrEqual(0.5);
        expect(Math.abs(a.rect.y - e.rect.y)).toBeLessThanOrEqual(0.02);
      }
      // Number chips flip to the reading side as well.
      const enChips = new Map(
        en.pages[p]!.blocks
          .filter((b): b is Extract<PlacedBlock, { kind: 'stepNumber' }> => b.kind === 'stepNumber')
          .map((b) => [b.stepId, b]),
      );
      for (const b of ar.pages[p]!.blocks) {
        if (b.kind !== 'stepNumber') continue;
        const e = enChips.get(b.stepId)!;
        expect(Math.abs(b.rect.x - (w - e.rect.x - e.rect.w))).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('row block [0] hugs the right margin under RTL', () => {
    const doc = makeDoc(6, { caption: () => undefined, languages: ['en', 'ar'] });
    const spec = pageSpec('A4');
    const ar = layoutDocument(doc, 'ar', spec, { columns: 2, cover: false, inventory: false });
    expect(ar.violations).toEqual([]);

    const right = spec.widthMm - spec.marginMm.right;
    const firstPage = ar.pages[0]!;
    const s1 = firstPage.blocks.find((b): b is StepBlock => b.kind === 'step' && b.stepId === 'S1')!;
    expect(Math.abs(s1.rect.x + s1.rect.w - right)).toBeLessThanOrEqual(0.02);
  });

  it('passes the audit with full furniture in Arabic', () => {
    const doc = makeDoc(14, { languages: ['en', 'ar'], warnings: true });
    const res = layoutDocument(doc, 'ar', pageSpec('A4'), { columns: 2 });
    expect(res.violations).toEqual([]);
    expect(res.dir).toBe('rtl');
  });
});
