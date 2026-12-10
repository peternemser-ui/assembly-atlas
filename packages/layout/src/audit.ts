/**
 * Independent geometry audit of a finished layout.
 *
 * This module re-derives guarantees G1–G3 from the final page geometry
 * alone, on purpose sharing no code with the packer: a packer bug becomes a
 * visible violation in LayoutResult.violations, never silent corruption.
 *
 * Checks (tolerance 0.01 mm, the output coordinate grid):
 *  G1 every rect — block rects and step internals — lies inside the page
 *     content box; flow blocks and page numbers do not overlap each other;
 *     step internals lie inside their panel and do not overlap each other.
 *  G2 callout rects lie inside their step panel (a callout outside its panel
 *     is a step separated from its callouts) and every panel has its
 *     step-number chip on the same page.
 *  G3 panels appear in reading order: ascending pages, descending never;
 *     within a page top-to-bottom by shelf row, and within a row
 *     left-to-right for LTR or right-to-left for RTL, judged by centroids.
 */
import type { LaidOutPage, LayoutViolation, PageSpec, RectMm } from './api.js';

const TOL = 0.01 + 1e-9;
/** Two panels whose tops differ by no more than this share a shelf row. */
const ROW_TOL = 0.02;

function inside(r: RectMm, outer: RectMm): boolean {
  return (
    r.x >= outer.x - TOL &&
    r.y >= outer.y - TOL &&
    r.x + r.w <= outer.x + outer.w + TOL &&
    r.y + r.h <= outer.y + outer.h + TOL
  );
}

function overlaps(a: RectMm, b: RectMm): boolean {
  return (
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > TOL &&
    Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > TOL
  );
}

/**
 * Audit pages against the content box of `page` for reading direction `dir`.
 * `stepNumberById` maps step ids to their 1-based assembly order; placed
 * steps missing from the map are exempt from the ordering check only.
 */
export function auditLayout(
  pages: readonly LaidOutPage[],
  page: PageSpec,
  dir: 'ltr' | 'rtl',
  stepNumberById: ReadonlyMap<string, number>,
): LayoutViolation[] {
  const v: LayoutViolation[] = [];
  const contentBox: RectMm = {
    x: page.marginMm.left,
    y: page.marginMm.top,
    w: page.widthMm - page.marginMm.left - page.marginMm.right,
    h: page.heightMm - page.marginMm.top - page.marginMm.bottom,
  };

  const placedSteps: { num: number; pageIndex: number; rect: RectMm; stepId: string }[] = [];
  const seenStepIds = new Set<string>();

  for (const p of pages) {
    // Everything that claims exclusive page area (chips ride on panels).
    const solids: { ref: string; rect: RectMm }[] = [];
    const stepRects = new Map<string, RectMm>();

    for (const b of p.blocks) {
      const ref = blockRef(b, p.index);
      if (!inside(b.rect, contentBox)) {
        v.push({ kind: 'overflow', pageIndex: p.index, blockRef: ref, detail: 'block escapes the page content box' });
      }
      if (b.kind === 'step') {
        if (stepRects.has(b.stepId) || seenStepIds.has(b.stepId)) {
          v.push({ kind: 'order', pageIndex: p.index, blockRef: ref, detail: `step "${b.stepId}" placed more than once` });
        }
        stepRects.set(b.stepId, b.rect);
        seenStepIds.add(b.stepId);
        solids.push({ ref, rect: b.rect });

        // Internals: inside the panel, inside the content box, no overlap.
        const internals: { name: string; rect: RectMm }[] = [{ name: 'figure', rect: b.figure }];
        if (b.caption) internals.push({ name: 'caption', rect: b.caption });
        b.calloutRects.forEach((r, i) => internals.push({ name: `callout[${i}]`, rect: r }));
        for (const part of internals) {
          if (!inside(part.rect, contentBox)) {
            v.push({ kind: 'overflow', pageIndex: p.index, blockRef: ref, detail: `${part.name} escapes the page content box` });
          }
          if (!inside(part.rect, b.rect)) {
            const kind = part.name.startsWith('callout') ? 'orphan' : 'overflow';
            v.push({ kind, pageIndex: p.index, blockRef: ref, detail: `${part.name} lies outside its step panel` });
          }
        }
        for (let i = 0; i < internals.length; i++) {
          for (let j = i + 1; j < internals.length; j++) {
            const a = internals[i]!;
            const c = internals[j]!;
            if (overlaps(a.rect, c.rect)) {
              v.push({ kind: 'overflow', pageIndex: p.index, blockRef: ref, detail: `${a.name} overlaps ${c.name}` });
            }
          }
        }

        const num = stepNumberById.get(b.stepId);
        if (num !== undefined) placedSteps.push({ num, pageIndex: p.index, rect: b.rect, stepId: b.stepId });
      } else if (b.kind !== 'stepNumber') {
        solids.push({ ref, rect: b.rect });
      }
    }

    // Pairwise exclusivity of solid blocks.
    for (let i = 0; i < solids.length; i++) {
      for (let j = i + 1; j < solids.length; j++) {
        const a = solids[i]!;
        const c = solids[j]!;
        if (overlaps(a.rect, c.rect)) {
          v.push({ kind: 'overflow', pageIndex: p.index, blockRef: a.ref, detail: `overlaps ${c.ref}` });
        }
      }
    }

    // Chips: each must sit on its own panel, on the same page (G2).
    const chipStepIds = new Set<string>();
    for (const b of p.blocks) {
      if (b.kind !== 'stepNumber') continue;
      chipStepIds.add(b.stepId);
      const panel = stepRects.get(b.stepId);
      if (!panel) {
        v.push({ kind: 'orphan', pageIndex: p.index, blockRef: blockRef(b, p.index), detail: `number chip for "${b.stepId}" has no step panel on its page` });
      } else if (!inside(b.rect, panel)) {
        v.push({ kind: 'overflow', pageIndex: p.index, blockRef: blockRef(b, p.index), detail: 'number chip lies outside its step panel' });
      }
    }
    for (const stepId of stepRects.keys()) {
      if (!chipStepIds.has(stepId)) {
        v.push({ kind: 'orphan', pageIndex: p.index, blockRef: `step:${stepId}`, detail: `step "${stepId}" has no number chip on its page` });
      }
    }
  }

  // G3: reading order over ascending step numbers.
  placedSteps.sort((a, b) => a.num - b.num || a.pageIndex - b.pageIndex);
  for (let i = 1; i < placedSteps.length; i++) {
    const a = placedSteps[i - 1]!;
    const b = placedSteps[i]!;
    if (b.num === a.num) continue; // duplicate already reported
    if (b.pageIndex < a.pageIndex) {
      v.push({ kind: 'order', pageIndex: b.pageIndex, blockRef: `step:${b.stepId}`, detail: `step ${b.num} appears before step ${a.num} (earlier page)` });
      continue;
    }
    if (b.pageIndex > a.pageIndex) continue;
    const dy = b.rect.y - a.rect.y;
    if (Math.abs(dy) <= ROW_TOL) {
      const ax = a.rect.x + a.rect.w / 2;
      const bx = b.rect.x + b.rect.w / 2;
      const forward = dir === 'ltr' ? bx > ax : bx < ax;
      if (!forward) {
        v.push({ kind: 'order', pageIndex: b.pageIndex, blockRef: `step:${b.stepId}`, detail: `step ${b.num} breaks ${dir} reading order within its row` });
      }
    } else if (dy < 0) {
      v.push({ kind: 'order', pageIndex: b.pageIndex, blockRef: `step:${b.stepId}`, detail: `step ${b.num} appears above step ${a.num}` });
    }
  }

  return v;
}

function blockRef(b: { kind: string }, pageIndex: number): string {
  const id =
    'stepId' in b && typeof (b as { stepId?: unknown }).stepId === 'string'
      ? (b as { stepId: string }).stepId
      : 'warningId' in b && typeof (b as { warningId?: unknown }).warningId === 'string'
        ? (b as { warningId: string }).warningId
        : `p${pageIndex}`;
  return `${b.kind}:${id}`;
}
