/**
 * The audit is independent of the packer: hand-built broken geometry must be
 * flagged. These pages are constructed directly, never produced by the
 * engine, proving a packer bug would surface as a violation.
 */
import { describe, expect, it } from 'vitest';
import { auditLayout, pageSpec, type LaidOutPage, type PlacedBlock, type RectMm } from '../src/index.js';

const spec = pageSpec('A4'); // content box x 12..198, y 12..283

function stepBlock(stepId: string, rect: RectMm): Extract<PlacedBlock, { kind: 'step' }> {
  return {
    kind: 'step',
    rect,
    stepId,
    figure: { x: rect.x + 3, y: rect.y + 13, w: rect.w - 6, h: rect.h - 20 },
    calloutRects: [],
    figureScale: 1,
  };
}

function chip(stepId: string, rect: RectMm, number: number): PlacedBlock {
  return { kind: 'stepNumber', rect: { x: rect.x + 3, y: rect.y + 3, w: 8, h: 8 }, stepId, number };
}

function page(index: number, blocks: PlacedBlock[]): LaidOutPage {
  return { index, blocks };
}

const numbers = new Map([
  ['S1', 1],
  ['S2', 2],
]);

describe('auditLayout (independent of the packer)', () => {
  it('accepts clean geometry', () => {
    const a = stepBlock('S1', { x: 12, y: 12, w: 80, h: 60 });
    const b = stepBlock('S2', { x: 100, y: 12, w: 80, h: 60 });
    const v = auditLayout(
      [page(1, [a, chip('S1', a.rect, 1), b, chip('S2', b.rect, 2)])],
      spec,
      'ltr',
      numbers,
    );
    expect(v).toEqual([]);
  });

  it('flags a block escaping the content box as overflow (G1)', () => {
    const a = stepBlock('S1', { x: 5, y: 12, w: 80, h: 60 }); // x < left margin
    const v = auditLayout([page(1, [a, chip('S1', a.rect, 1)])], spec, 'ltr', numbers);
    expect(v.some((x) => x.kind === 'overflow')).toBe(true);
  });

  it('flags overlapping panels as overflow (G1)', () => {
    const a = stepBlock('S1', { x: 12, y: 12, w: 80, h: 60 });
    const b = stepBlock('S2', { x: 50, y: 30, w: 80, h: 60 });
    const v = auditLayout(
      [page(1, [a, chip('S1', a.rect, 1), b, chip('S2', b.rect, 2)])],
      spec,
      'ltr',
      numbers,
    );
    expect(v.some((x) => x.kind === 'overflow')).toBe(true);
  });

  it('flags a callout outside its panel as an orphan (G2)', () => {
    const a = stepBlock('S1', { x: 12, y: 12, w: 80, h: 60 });
    a.calloutRects = [{ x: 12, y: 80, w: 12, h: 6 }]; // below the panel
    const v = auditLayout([page(1, [a, chip('S1', a.rect, 1)])], spec, 'ltr', numbers);
    expect(v.some((x) => x.kind === 'orphan')).toBe(true);
  });

  it('flags reversed reading order within a row (G3, ltr)', () => {
    const a = stepBlock('S1', { x: 100, y: 12, w: 80, h: 60 }); // step 1 on the right
    const b = stepBlock('S2', { x: 12, y: 12, w: 80, h: 60 }); // step 2 on the left
    const v = auditLayout(
      [page(1, [a, chip('S1', a.rect, 1), b, chip('S2', b.rect, 2)])],
      spec,
      'ltr',
      numbers,
    );
    expect(v.some((x) => x.kind === 'order')).toBe(true);
  });

  it('accepts the same row reversed under rtl (G3)', () => {
    const a = stepBlock('S1', { x: 100, y: 12, w: 80, h: 60 });
    const b = stepBlock('S2', { x: 12, y: 12, w: 80, h: 60 });
    const v = auditLayout(
      [page(1, [a, chip('S1', a.rect, 1), b, chip('S2', b.rect, 2)])],
      spec,
      'rtl',
      numbers,
    );
    expect(v.filter((x) => x.kind === 'order')).toEqual([]);
  });

  it('flags a later step on an earlier page (G3)', () => {
    const a = stepBlock('S1', { x: 12, y: 12, w: 80, h: 60 });
    const b = stepBlock('S2', { x: 12, y: 12, w: 80, h: 60 });
    const v = auditLayout(
      [page(1, [b, chip('S2', b.rect, 2)]), page(2, [a, chip('S1', a.rect, 1)])],
      spec,
      'ltr',
      numbers,
    );
    expect(v.some((x) => x.kind === 'order')).toBe(true);
  });

  it('flags a panel whose number chip is missing (G2)', () => {
    const a = stepBlock('S1', { x: 12, y: 12, w: 80, h: 60 });
    const v = auditLayout([page(1, [a])], spec, 'ltr', numbers);
    expect(v.some((x) => x.kind === 'orphan')).toBe(true);
  });
});
