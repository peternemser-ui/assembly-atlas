/**
 * layoutDocument — InstructionDoc × language × page → positioned pages,
 * honoring the api.ts guarantees G1–G5.
 *
 * Pipeline:
 *
 * 1. blocks.ts resolves all text for the layout language; missing strings
 *    are measured at the language's expansion budget (G4).
 *
 * 2. Candidate sizing. For every step and every span s in 1..columns the
 *    panel is sized bottom-up: number chip, figure at its aspect ratio,
 *    measured caption, wrapped callout chip rows, padding. A figure shrinks
 *    below natural size only when the panel would otherwise exceed an empty
 *    page's flow height, and never below minFigureWidthMm. A span that
 *    cannot satisfy both bounds yields no candidate; a step with no
 *    candidate at any span is reported as an `unplaceable` violation and
 *    excluded — G1/G2 are never traded away by the optimizer (they are
 *    structural, see badness.ts).
 *
 * 3. Page breaking. Classic optimal line-breaking adapted to shelf-packed
 *    pages: the outer DP state is the index of the step that starts a fresh
 *    page (memoized right-to-left). For each start, feasible single-page
 *    fills are enumerated by an inner DP over shelf-row span compositions,
 *    pareto-pruned per (next step, last span) on (used height, cost, area).
 *    Scored terms are badness.ts exactly, except page-count pressure, which
 *    is linearized as PAGE_PRESSURE per page inside the DP (the thresholded
 *    form is reported in stats; both are monotone in page count, so the
 *    linear form steers the same way). Ties break on the lower span
 *    sequence, then the lower break index — fully deterministic (G5).
 *
 * 4. Furniture. Cover, warning bars and the inventory section flow at the
 *    top of page 1 in that order (spilling onto further pages only when
 *    needed); steps start right below them when they fit, else on the next
 *    page — whichever scores better. Every page gets a page number in a
 *    reserved footer strip; every panel gets a step-number chip. For RTL
 *    languages every x is mirrored about the content box after packing
 *    (x' = left + right - x - w), which is exactly right-to-left shelf
 *    filling with row block [0] hugging the right margin (G3).
 *
 * 5. audit.ts re-derives G1–G3 from the final geometry, independent of the
 *    packer. stats.deterministicHash = hashValue(pages) from @atlas/core.
 *
 * Pure function of its inputs: no Date, no randomness, no I/O. It never
 * throws on measurable content — impossible fits surface as violations.
 */
import { LANGUAGES, hashValue, type InstructionDoc, type LangCode } from '@atlas/core';
import type {
  LaidOutPage,
  LayoutFn,
  LayoutOptions,
  LayoutResult,
  LayoutStats,
  LayoutViolation,
  PageSpec,
  PlacedBlock,
  RectMm,
} from './api.js';
import {
  FOOTER_GAP_MM,
  FOOTER_H_MM,
  MIN_FIGURE_WIDTH_MM,
  PAGE_NUMBER_W_MM,
  PANEL_PAD_MM,
  buildBlocks,
  coverHeightMm,
  partsGridChunks,
  spanWidthMm,
  toolsRowChunks,
  warningBarHeightMm,
  type StepBlockSpec,
} from './blocks.js';
import { CAPTION_FONT_MM, measureText } from './measure.js';
import {
  mapBlockRects,
  mirrorRect,
  panelFixedHeightMm,
  panelHeightMm,
  placeRows,
  roundRect,
  type PanelSize,
} from './pack.js';
import { PAGE_PRESSURE, SPAN_INCONSISTENCY, pagePressure, scaleDeviation, wasteScore } from './badness.js';
import { auditLayout } from './audit.js';

const EPS = 1e-9;

/* ------------------------- candidate sizing ------------------------- */

interface Candidate {
  span: number;
  widthMm: number;
  heightMm: number;
  figureScale: number;
  figWMm: number;
  figHMm: number;
  captionHMm: number;
  areaMm2: number;
}

function buildCandidates(
  spec: StepBlockSpec,
  columns: number,
  flowW: number,
  flowH: number,
  gapMm: number,
): (Candidate | undefined)[] {
  const out: (Candidate | undefined)[] = [];
  for (let span = 1; span <= columns; span++) {
    out.push(sizeCandidate(spec, span, columns, flowW, flowH, gapMm));
  }
  return out;
}

function sizeCandidate(
  spec: StepBlockSpec,
  span: number,
  columns: number,
  flowW: number,
  flowH: number,
  gapMm: number,
): Candidate | undefined {
  const widthMm = spanWidthMm(span, columns, flowW, gapMm);
  const innerW = widthMm - 2 * PANEL_PAD_MM;
  const naturalFigW = innerW;
  if (naturalFigW < spec.minFigureWidthMm - EPS) return undefined;

  const captionHMm =
    spec.captionText === ''
      ? 0
      : measureText(spec.captionText, spec.captionScript, CAPTION_FONT_MM, innerW, spec.captionExpansion)
          .heightMm;
  const fixedH = panelFixedHeightMm(captionHMm, spec.calloutWidthsMm, innerW);
  const naturalFigH = naturalFigW / spec.figureAspect;

  let figureScale = 1;
  if (fixedH + naturalFigH > flowH + EPS) {
    const availFigH = flowH - fixedH;
    if (availFigH <= EPS) return undefined;
    figureScale = Math.min(1, (availFigH * spec.figureAspect) / naturalFigW);
    if (figureScale * naturalFigW < spec.minFigureWidthMm - EPS) return undefined;
  }
  const figWMm = naturalFigW * figureScale;
  const figHMm = figWMm / spec.figureAspect;
  const heightMm = panelHeightMm(figHMm, captionHMm, spec.calloutWidthsMm, innerW);
  return { span, widthMm, heightMm, figureScale, figWMm, figHMm, captionHMm, areaMm2: widthMm * heightMm };
}

/* ----------------------- page-fill enumeration ---------------------- */

interface RowItem {
  idx: number;
  span: number;
}

interface FillState {
  usedH: number;
  cost: number; // scale deviations + span inconsistencies so far
  area: number;
  lastSpan: number; // 0 before the first panel
  prev: FillState | undefined;
  row: RowItem[] | undefined; // the row that produced this state
}

/** All span sequences with sum <= columns, lexicographically ascending. */
function compositions(columns: number): number[][] {
  const out: number[][] = [];
  const rec = (acc: number[], sum: number): void => {
    if (acc.length > 0) out.push([...acc]);
    for (let s = 1; s <= columns - sum; s++) {
      acc.push(s);
      rec(acc, sum + s);
      acc.pop();
    }
  };
  rec([], 0);
  out.sort(compareSpanSeq);
  return out;
}

function compareSpanSeq(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const d = a[i]! - b[i]!;
    if (d !== 0) return d;
  }
  return a.length - b.length;
}

/** Keep insertion order; drop states dominated within the same lastSpan. */
function addState(map: Map<number, FillState[]>, key: number, s: FillState): void {
  const list = map.get(key);
  if (!list) {
    map.set(key, [s]);
    return;
  }
  for (const e of list) {
    if (
      e.lastSpan === s.lastSpan &&
      e.usedH <= s.usedH + EPS &&
      e.cost <= s.cost + EPS &&
      e.area >= s.area - EPS
    ) {
      return; // dominated (first-found wins exact ties)
    }
  }
  const kept = list.filter(
    (e) =>
      !(
        e.lastSpan === s.lastSpan &&
        s.usedH <= e.usedH + EPS &&
        s.cost <= e.cost + EPS &&
        s.area >= e.area - EPS
      ),
  );
  kept.push(s);
  map.set(key, kept);
}

/**
 * Enumerate feasible fills of one page of height `H` starting at step
 * `start`: for each reachable end index, the surviving (pareto) states.
 */
function pageFills(
  start: number,
  H: number,
  cands: readonly (readonly (Candidate | undefined)[])[],
  n: number,
  gapMm: number,
  comps: readonly (readonly number[])[],
): Map<number, FillState[]> {
  const states = new Map<number, FillState[]>();
  states.set(start, [{ usedH: 0, cost: 0, area: 0, lastSpan: 0, prev: undefined, row: undefined }]);
  if (H <= EPS) {
    states.delete(start);
    return states;
  }
  for (let m = start; m < n; m++) {
    const list = states.get(m);
    if (!list) continue;
    for (const st of list) {
      for (const comp of comps) {
        if (m + comp.length > n) continue;
        let rowH = 0;
        let rowArea = 0;
        let cost = st.cost;
        let last = st.lastSpan;
        let ok = true;
        const row: RowItem[] = [];
        for (let k = 0; k < comp.length; k++) {
          const span = comp[k]!;
          const cand = cands[m + k]![span - 1];
          if (!cand) {
            ok = false;
            break;
          }
          rowH = Math.max(rowH, cand.heightMm);
          rowArea += cand.areaMm2;
          cost += scaleDeviation(cand.figureScale);
          if (last !== 0 && last !== span) cost += SPAN_INCONSISTENCY;
          last = span;
          row.push({ idx: m + k, span });
        }
        if (!ok) continue;
        const usedH = st.usedH + (st.usedH > 0 ? gapMm : 0) + rowH;
        if (usedH > H + 1e-6) continue;
        addState(states, m + comp.length, {
          usedH,
          cost,
          area: st.area + rowArea,
          lastSpan: last,
          prev: st,
          row,
        });
      }
    }
  }
  states.delete(start); // an empty page is not a fill
  return states;
}

function spanSeqOf(state: FillState): number[] {
  const rows: RowItem[][] = [];
  for (let s: FillState | undefined = state; s && s.row; s = s.prev) rows.unshift(s.row);
  return rows.flat().map((r) => r.span);
}

function rowsOf(state: FillState): RowItem[][] {
  const rows: RowItem[][] = [];
  for (let s: FillState | undefined = state; s && s.row; s = s.prev) rows.unshift(s.row);
  return rows;
}

/* ----------------------------- the engine --------------------------- */

export const layoutDocument: LayoutFn = (
  doc: InstructionDoc,
  lang: LangCode,
  page: PageSpec,
  options?: LayoutOptions,
): LayoutResult => {
  const columns = Math.max(1, Math.floor(options?.columns ?? 2));
  const gapMm = options?.gapMm ?? 5;
  const withCover = options?.cover ?? true;
  const withInventory = options?.inventory ?? true;

  const info = LANGUAGES[lang];
  const dir = info.dir;

  const left = page.marginMm.left;
  const top = page.marginMm.top;
  const right = page.widthMm - page.marginMm.right;
  const bottom = page.heightMm - page.marginMm.bottom;
  const flowW = right - left;
  const flowBottom = bottom - FOOTER_H_MM - FOOTER_GAP_MM;
  const flowH = flowBottom - top;
  const contentArea = (right - left) * (bottom - top);
  const pageNumberArea = PAGE_NUMBER_W_MM * FOOTER_H_MM;

  const stepNumberById = new Map<string, number>(doc.steps.map((s) => [s.id, s.index]));

  if (flowW <= 0 || flowH <= 0 || contentArea <= 0) {
    const pages: LaidOutPage[] = [];
    return {
      doc: { id: doc.id },
      lang,
      dir,
      page,
      pages,
      stats: emptyStats(pages),
      violations: [{ kind: 'unplaceable', detail: 'page content box is empty' }],
    };
  }

  const blocks = buildBlocks(doc, lang, { cover: withCover, inventory: withInventory });

  /* ---- furniture: cover, warning bars, inventory, stacked full width ---- */

  const furniturePages: PlacedBlock[][] = [];
  let furnBlocks: PlacedBlock[] = [];
  let furnY = top;
  const placeFurniture = (h: number, build: (rect: RectMm) => PlacedBlock): void => {
    let y = furnBlocks.length === 0 ? top : furnY + gapMm;
    if (y + h > flowBottom + EPS && furnBlocks.length > 0) {
      furniturePages.push(furnBlocks);
      furnBlocks = [];
      y = top;
    }
    const rect: RectMm = { x: left, y, w: flowW, h: Math.min(h, flowH) };
    furnBlocks.push(build(rect));
    furnY = y + rect.h;
  };

  if (blocks.cover) {
    placeFurniture(coverHeightMm(flowH), (rect) => ({ kind: 'cover', rect }));
  }
  for (const wb of blocks.warningBars) {
    placeFurniture(warningBarHeightMm(wb.text, flowW, flowH), (rect) => ({
      kind: 'warningBar',
      rect,
      warningId: wb.warningId,
    }));
  }
  for (const chunk of partsGridChunks(blocks.partIds, flowW, flowH)) {
    placeFurniture(chunk.heightMm, (rect) => ({ kind: 'partsGrid', rect, partIds: chunk.ids }));
  }
  for (const chunk of toolsRowChunks(blocks.toolIds, flowW, flowH)) {
    placeFurniture(chunk.heightMm, (rect) => ({ kind: 'toolsRow', rect, toolIds: chunk.ids }));
  }

  const firstPartial = furnBlocks.length > 0 ? furnBlocks : undefined;
  const firstPartialBottom = furnY;
  const firstPartialArea = firstPartial
    ? firstPartial.reduce((a, b) => a + b.rect.w * b.rect.h, 0)
    : 0;

  /* ---- candidates + unplaceable detection ---- */

  const violations: LayoutViolation[] = [];
  const placeable: StepBlockSpec[] = [];
  const cands: (Candidate | undefined)[][] = [];
  for (const spec of blocks.steps) {
    const c = buildCandidates(spec, columns, flowW, flowH, gapMm);
    if (c.every((x) => x === undefined)) {
      violations.push({
        kind: 'unplaceable',
        blockRef: `step:${spec.stepId}`,
        detail: `step ${spec.number} fits no page at minimum figure width ${MIN_FIGURE_WIDTH_MM} mm`,
      });
    } else {
      placeable.push(spec);
      cands.push(c);
    }
  }
  const n = placeable.length;
  const comps = compositions(columns);

  /* ---- outer DP: best page breaking for fresh pages ---- */

  interface Memo {
    cost: number;
    choice: { end: number; state: FillState } | undefined;
  }
  const memo: (Memo | undefined)[] = new Array<Memo | undefined>(n + 1).fill(undefined);
  memo[n] = { cost: 0, choice: undefined };

  const pickBest = (
    fills: Map<number, FillState[]>,
    baseArea: number,
  ): { end: number; state: FillState; total: number } | undefined => {
    let best: { end: number; state: FillState; total: number } | undefined;
    const ends = [...fills.keys()].sort((a, b) => a - b);
    for (const end of ends) {
      const tail = memo[end];
      if (!tail) continue;
      for (const st of fills.get(end)!) {
        const fill = (baseArea + pageNumberArea + st.area) / contentArea;
        const total = st.cost + wasteScore(fill) + PAGE_PRESSURE + tail.cost;
        if (
          !best ||
          total < best.total - EPS ||
          (Math.abs(total - best.total) <= EPS &&
            (compareSpanSeq(spanSeqOf(st), spanSeqOf(best.state)) < 0 ||
              (compareSpanSeq(spanSeqOf(st), spanSeqOf(best.state)) === 0 && end < best.end)))
        ) {
          best = { end, state: st, total };
        }
      }
    }
    return best;
  };

  for (let i = n - 1; i >= 0; i--) {
    const fills = pageFills(i, flowH, cands, n, gapMm, comps);
    const best = pickBest(fills, 0);
    // Every placeable step fits an empty page alone (candidates are sized
    // against flowH), so `best` is always defined here.
    memo[i] = best ? { cost: best.total, choice: { end: best.end, state: best.state } } : { cost: 0, choice: undefined };
  }

  /* ---- first page: share with furniture, or start fresh ---- */

  let firstFill: { end: number; state: FillState } | undefined;
  let chainStart = 0;
  if (n > 0 && firstPartial) {
    const h1 = flowBottom - (firstPartialBottom + gapMm);
    const fillsA = h1 > EPS ? pageFills(0, h1, cands, n, gapMm, comps) : new Map<number, FillState[]>();
    const bestA = pickBest(fillsA, firstPartialArea);
    const costB =
      wasteScore((firstPartialArea + pageNumberArea) / contentArea) + PAGE_PRESSURE + memo[0]!.cost;
    if (bestA && bestA.total <= costB + EPS) {
      firstFill = { end: bestA.end, state: bestA.state };
      chainStart = bestA.end;
    }
  }

  /* ---- emit pages ---- */

  const pagesBlocks: PlacedBlock[][] = furniturePages.map((b) => [...b]);

  const toPanel = (item: RowItem): PanelSize => {
    const spec = placeable[item.idx]!;
    const cand = cands[item.idx]![item.span - 1]!;
    return {
      stepId: spec.stepId,
      number: spec.number,
      span: item.span,
      widthMm: cand.widthMm,
      heightMm: cand.heightMm,
      figureScale: cand.figureScale,
      figWMm: cand.figWMm,
      figHMm: cand.figHMm,
      captionHMm: cand.captionHMm,
      calloutWidthsMm: spec.calloutWidthsMm,
    };
  };
  const emitRows = (state: FillState, startY: number, into: PlacedBlock[]): void => {
    const rows = rowsOf(state).map((row) => row.map(toPanel));
    const placed = placeRows(rows, left, startY, gapMm);
    into.push(...placed.blocks);
  };

  if (firstPartial) {
    const pageArr = [...firstPartial];
    if (firstFill) emitRows(firstFill.state, firstPartialBottom + gapMm, pageArr);
    pagesBlocks.push(pageArr);
  }
  let i = chainStart;
  while (i < n) {
    const m = memo[i];
    if (!m || !m.choice) break; // defensive; cannot happen for sized candidates
    const arr: PlacedBlock[] = [];
    emitRows(m.choice.state, top, arr);
    pagesBlocks.push(arr);
    i = m.choice.end;
  }

  // Page numbers in the reserved footer strip (inside the content box).
  const total = pagesBlocks.length;
  pagesBlocks.forEach((arr, idx) => {
    arr.push({
      kind: 'pageNumber',
      rect: {
        x: left + (flowW - PAGE_NUMBER_W_MM) / 2,
        y: flowBottom + FOOTER_GAP_MM,
        w: PAGE_NUMBER_W_MM,
        h: FOOTER_H_MM,
      },
      number: idx + 1,
      total,
    });
  });

  // RTL: mirror every x about the content box, then round onto the grid.
  const finalize = (b: PlacedBlock): PlacedBlock => {
    const mirrored = dir === 'rtl' ? mapBlockRects(b, (r) => mirrorRect(r, left, right)) : b;
    return mapBlockRects(mirrored, roundRect);
  };
  const pages: LaidOutPage[] = pagesBlocks.map((arr, idx) => ({
    index: idx + 1,
    blocks: arr.map(finalize),
  }));

  /* ---- audit + stats ---- */

  violations.push(...auditLayout(pages, page, dir, stepNumberById));

  const stats = computeStats(pages, doc, columns, gapMm, flowW, contentArea);

  return { doc: { id: doc.id }, lang, dir, page, pages, stats, violations };
};

/* ------------------------------- stats ------------------------------ */

function emptyStats(pages: LaidOutPage[]): LayoutStats {
  return {
    pageCount: 0,
    stepsPerPage: [],
    fillRatios: [],
    badness: 0,
    deterministicHash: hashValue(pages),
  };
}

function computeStats(
  pages: LaidOutPage[],
  doc: InstructionDoc,
  columns: number,
  gapMm: number,
  flowW: number,
  contentArea: number,
): LayoutStats {
  const colW = (flowW - (columns - 1) * gapMm) / columns;
  const stepsPerPage: number[] = [];
  const fillRatios: number[] = [];
  let badness = 0;

  const numberById = new Map<string, number>(doc.steps.map((s) => [s.id, s.index]));

  for (const p of pages) {
    let area = 0;
    const stepBlocks: { num: number; span: number; scale: number }[] = [];
    for (const b of p.blocks) {
      if (b.kind === 'stepNumber') continue; // rides on its panel
      area += b.rect.w * b.rect.h;
      if (b.kind === 'step') {
        const span = Math.max(1, Math.min(columns, Math.round((b.rect.w + gapMm) / (colW + gapMm))));
        stepBlocks.push({ num: numberById.get(b.stepId) ?? 0, span, scale: b.figureScale });
      }
    }
    const fill = Math.min(1, Math.round((area / contentArea) * 10000) / 10000);
    fillRatios.push(fill);
    stepsPerPage.push(stepBlocks.length);
    badness += wasteScore(fill);

    stepBlocks.sort((a, b) => a.num - b.num);
    for (let i = 0; i < stepBlocks.length; i++) {
      badness += scaleDeviation(stepBlocks[i]!.scale);
      if (i > 0 && stepBlocks[i]!.span !== stepBlocks[i - 1]!.span) badness += SPAN_INCONSISTENCY;
    }
  }
  badness += pagePressure(pages.length, doc.steps.length);

  return {
    pageCount: pages.length,
    stepsPerPage,
    fillRatios,
    badness: Math.round(badness * 100) / 100,
    deterministicHash: hashValue(pages),
  };
}
