/**
 * Public contract of the layout engine — THE hard core of Assembly Atlas.
 *
 * The engine turns a validated InstructionDoc into absolutely-positioned
 * pages for a given language and page spec. Both editions consume it: the
 * print renderer paginates with a physical PageSpec; the interactive app
 * uses viewport-shaped specs for its print-preview mode.
 *
 * Guarantees (enforced by tests — these ARE the checkable bar):
 *  G1 No overflow: every placed block lies fully inside the page content box.
 *  G2 No orphans: a step panel and its callouts are never split across pages.
 *  G3 Order: step panels appear in reading order — left-to-right rows for LTR
 *     languages, right-to-left rows for RTL (Arabic), top-to-bottom always.
 *  G4 Expansion-proof: a document that lays out in its default language lays
 *     out violation-free in every declared language, including the +35%
 *     German budget and RTL mirroring.
 *  G5 Deterministic: identical input produces an identical LayoutResult
 *     (stats.deterministicHash is stable across runs and platforms).
 */
import type { InstructionDoc, LangCode } from '@atlas/core';

export interface PageSpec {
  /** Physical format of a page. */
  format: 'A4' | 'Letter' | 'A5' | 'Custom';
  orientation: 'portrait' | 'landscape';
  widthMm: number;
  heightMm: number;
  marginMm: { top: number; right: number; bottom: number; left: number };
}

export const PAGE_FORMATS: Record<'A4' | 'Letter' | 'A5', { widthMm: number; heightMm: number }> = {
  A4: { widthMm: 210, heightMm: 297 },
  Letter: { widthMm: 215.9, heightMm: 279.4 },
  A5: { widthMm: 148, heightMm: 210 },
};

export function pageSpec(
  format: 'A4' | 'Letter' | 'A5',
  orientation: 'portrait' | 'landscape' = 'portrait',
  marginMm = { top: 12, right: 12, bottom: 14, left: 12 },
): PageSpec {
  const f = PAGE_FORMATS[format];
  const [widthMm, heightMm] =
    orientation === 'portrait' ? [f.widthMm, f.heightMm] : [f.heightMm, f.widthMm];
  return { format, orientation, widthMm, heightMm, marginMm };
}

export interface LayoutOptions {
  /** Target grid columns for step panels (engine may use fewer for big panels). Default 2. */
  columns?: number;
  /** Gap between blocks in mm. Default 5. */
  gapMm?: number;
  /** Include the cover block (title, meta, difficulty). Default true. */
  cover?: boolean;
  /** Include the parts/tools inventory spread. Default true. */
  inventory?: boolean;
}

/* ----------------------------- output ----------------------------- */

export interface LayoutResult {
  doc: { id: string };
  lang: LangCode;
  dir: 'ltr' | 'rtl';
  page: PageSpec;
  pages: LaidOutPage[];
  stats: LayoutStats;
  /** MUST be empty for a conforming layout; non-empty means the engine could not satisfy G1–G4. */
  violations: LayoutViolation[];
}

export interface LaidOutPage {
  /** 1-based. */
  index: number;
  blocks: PlacedBlock[];
}

/** mm, origin at the page's top-left corner (NOT the margin box). */
export interface RectMm {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PlacedBlock =
  | { kind: 'cover'; rect: RectMm }
  | { kind: 'warningBar'; rect: RectMm; warningId: string }
  | { kind: 'partsGrid'; rect: RectMm; partIds: string[] }
  | { kind: 'toolsRow'; rect: RectMm; toolIds: string[] }
  | {
      kind: 'step';
      rect: RectMm;
      stepId: string;
      /** Illustration box inside rect (page coordinates). */
      figure: RectMm;
      /** Text/callout boxes inside rect (page coordinates). */
      caption?: RectMm;
      calloutRects: RectMm[];
      /** Scale applied to the illustration relative to its natural size (1 = natural). */
      figureScale: number;
    }
  | { kind: 'stepNumber'; rect: RectMm; stepId: string; number: number }
  | { kind: 'pageNumber'; rect: RectMm; number: number; total: number };

export interface LayoutStats {
  pageCount: number;
  stepsPerPage: number[];
  /** Fraction of each page's content box covered by blocks (0..1). */
  fillRatios: number[];
  /** Aggregate badness score the optimizer minimized (lower is better). */
  badness: number;
  /** Stable hash of the full pages array — the determinism guarantee. */
  deterministicHash: string;
}

export type LayoutViolationKind =
  | 'overflow'          // G1: block escapes the content box
  | 'orphan'            // G2: step separated from its callouts
  | 'order'             // G3: reading order broken
  | 'unplaceable';      // a block cannot fit any page at minimum scale

export interface LayoutViolation {
  kind: LayoutViolationKind;
  pageIndex?: number;
  blockRef?: string;
  detail: string;
}

/* --------------------------- entry point --------------------------- */

/**
 * Lay out a document for one language.
 * Pure function of its inputs; never throws on content it can measure —
 * impossible fits surface as violations, not exceptions.
 */
export type LayoutFn = (
  doc: InstructionDoc,
  lang: LangCode,
  page: PageSpec,
  options?: LayoutOptions,
) => LayoutResult;
