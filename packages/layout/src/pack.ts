/**
 * Within-page packing geometry.
 *
 * Pages are a column grid (LayoutOptions.columns); step panels occupy
 * 1..columns columns and are packed onto shelf rows filled in reading
 * order, rows top-aligned and stacked downward. All geometry here is
 * produced in logical left-to-right coordinates; for RTL languages the
 * engine mirrors every x about the content box afterwards
 * (x' = left + right - x - w), which both makes block [0] of a row hug the
 * right margin and flips panel-internal chips to the reading side.
 *
 * Panel internal layout (top to bottom, inside PANEL_PAD_MM padding):
 *   number chip (reading corner) / figure box / caption / callout chip rows.
 * The height formula lives here (panelHeightMm) and is the single source of
 * truth shared by the engine's candidate sizing and placePanel, so a placed
 * panel always exactly matches its sized height.
 */
import type { PlacedBlock, RectMm } from './api.js';
import {
  CALLOUT_GAP_MM,
  CALLOUT_H_MM,
  CALLOUT_W_MM,
  PANEL_INNER_GAP_MM,
  PANEL_PAD_MM,
  STEP_CHIP_MM,
} from './blocks.js';
import { r2 } from './measure.js';

export type PlacedStep = Extract<PlacedBlock, { kind: 'step' }>;
export type PlacedStepNumber = Extract<PlacedBlock, { kind: 'stepNumber' }>;

/** A fully sized step panel, ready to place. */
export interface PanelSize {
  stepId: string;
  number: number;
  span: number;
  widthMm: number;
  heightMm: number;
  figureScale: number;
  figWMm: number;
  figHMm: number;
  captionHMm: number;
  /** Desired chip widths in callout order; capped to the inner width here. */
  calloutWidthsMm: number[];
}

/**
 * Greedy row wrap of callout chips with per-chip widths. Each chip is capped
 * to the inner width; a chip that no longer fits its row starts the next.
 * Returns rows of capped widths, preserving callout order.
 */
export function calloutRows(widthsMm: number[], innerWMm: number): number[][] {
  const rows: number[][] = [];
  let row: number[] = [];
  let used = 0;
  for (const w of widthsMm) {
    const capped = Math.min(w, innerWMm);
    const needed = row.length === 0 ? capped : CALLOUT_GAP_MM + capped;
    if (row.length > 0 && used + needed > innerWMm) {
      rows.push(row);
      row = [capped];
      used = capped;
    } else {
      row.push(capped);
      used += needed;
    }
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

/** Total height of the callout chip rows (0 when there are no callouts). */
export function calloutsHeightMm(widthsMm: number[], innerWMm: number): number {
  if (widthsMm.length === 0) return 0;
  const rows = calloutRows(widthsMm, innerWMm).length;
  return rows * CALLOUT_H_MM + (rows - 1) * CALLOUT_GAP_MM;
}

/** Panel height excluding the figure: padding, chip, caption, callouts. */
export function panelFixedHeightMm(
  captionHMm: number,
  calloutWidthsMm: number[],
  innerWMm: number,
): number {
  let h = PANEL_PAD_MM + STEP_CHIP_MM + PANEL_INNER_GAP_MM;
  if (captionHMm > 0) h += PANEL_INNER_GAP_MM + captionHMm;
  if (calloutWidthsMm.length > 0) h += PANEL_INNER_GAP_MM + calloutsHeightMm(calloutWidthsMm, innerWMm);
  return h + PANEL_PAD_MM;
}

/** Full panel height for a figure of `figHMm`. */
export function panelHeightMm(
  figHMm: number,
  captionHMm: number,
  calloutWidthsMm: number[],
  innerWMm: number,
): number {
  return panelFixedHeightMm(captionHMm, calloutWidthsMm, innerWMm) + figHMm;
}

/**
 * Place one panel at page coordinates (x, y): the step block with its
 * internal rects plus the separate step-number chip block.
 */
export function placePanel(p: PanelSize, x: number, y: number): { step: PlacedStep; chip: PlacedStepNumber } {
  const innerX = x + PANEL_PAD_MM;
  const innerW = p.widthMm - 2 * PANEL_PAD_MM;

  const chipRect: RectMm = { x: innerX, y: y + PANEL_PAD_MM, w: STEP_CHIP_MM, h: STEP_CHIP_MM };

  const figY = y + PANEL_PAD_MM + STEP_CHIP_MM + PANEL_INNER_GAP_MM;
  const figure: RectMm = {
    x: innerX + (innerW - p.figWMm) / 2,
    y: figY,
    w: p.figWMm,
    h: p.figHMm,
  };

  let cursorY = figY + p.figHMm;
  let caption: RectMm | undefined;
  if (p.captionHMm > 0) {
    cursorY += PANEL_INNER_GAP_MM;
    caption = { x: innerX, y: cursorY, w: innerW, h: p.captionHMm };
    cursorY += p.captionHMm;
  }

  const calloutRects: RectMm[] = [];
  if (p.calloutWidthsMm.length > 0) {
    cursorY += PANEL_INNER_GAP_MM;
    const rows = calloutRows(p.calloutWidthsMm, innerW);
    let rowY = cursorY;
    for (const row of rows) {
      let chipX = innerX;
      for (const w of row) {
        calloutRects.push({ x: chipX, y: rowY, w, h: CALLOUT_H_MM });
        chipX += w + CALLOUT_GAP_MM;
      }
      rowY += CALLOUT_H_MM + CALLOUT_GAP_MM;
    }
  }

  const step: PlacedStep = {
    kind: 'step',
    rect: { x, y, w: p.widthMm, h: p.heightMm },
    stepId: p.stepId,
    figure,
    caption,
    calloutRects,
    figureScale: p.figureScale,
  };
  const chip: PlacedStepNumber = { kind: 'stepNumber', rect: chipRect, stepId: p.stepId, number: p.number };
  return { step, chip };
}

/**
 * Place shelf rows starting at (originX, startY). Panels within a row are
 * laid left to right separated by gapMm; rows advance by their tallest
 * panel plus gapMm. Returns the blocks and the bottom edge used.
 */
export function placeRows(
  rows: PanelSize[][],
  originX: number,
  startY: number,
  gapMm: number,
): { blocks: PlacedBlock[]; bottomY: number } {
  const blocks: PlacedBlock[] = [];
  let y = startY;
  let bottomY = startY;
  for (const row of rows) {
    let x = originX;
    let rowH = 0;
    for (const p of row) {
      const placed = placePanel(p, x, y);
      blocks.push(placed.step, placed.chip);
      x += p.widthMm + gapMm;
      rowH = Math.max(rowH, p.heightMm);
    }
    bottomY = y + rowH;
    y = bottomY + gapMm;
  }
  return { blocks, bottomY };
}

/* ------------------------- rect transforms ------------------------- */

/** Apply `f` to every rect a block carries (outer rect and internals). */
export function mapBlockRects(b: PlacedBlock, f: (r: RectMm) => RectMm): PlacedBlock {
  switch (b.kind) {
    case 'step':
      return {
        ...b,
        rect: f(b.rect),
        figure: f(b.figure),
        caption: b.caption ? f(b.caption) : undefined,
        calloutRects: b.calloutRects.map(f),
      };
    case 'cover':
      return { ...b, rect: f(b.rect) };
    case 'warningBar':
      return { ...b, rect: f(b.rect) };
    case 'partsGrid':
      return { ...b, rect: f(b.rect) };
    case 'toolsRow':
      return { ...b, rect: f(b.rect) };
    case 'stepNumber':
      return { ...b, rect: f(b.rect) };
    case 'pageNumber':
      return { ...b, rect: f(b.rect) };
  }
}

/** Mirror a rect about the content box [left, right] (RTL reading order). */
export function mirrorRect(r: RectMm, contentLeft: number, contentRight: number): RectMm {
  return { ...r, x: contentLeft + contentRight - r.x - r.w };
}

/** Round a rect onto the 0.01 mm output grid. */
export function roundRect(r: RectMm): RectMm {
  return { x: r2(r.x), y: r2(r.y), w: r2(r.w), h: r2(r.h) };
}
