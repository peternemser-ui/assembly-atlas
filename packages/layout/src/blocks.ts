/**
 * Abstract blocks: the language-resolved, page-independent content the
 * packer places. This module owns every layout constant (mm) and the rule
 * for resolving localizable text under a layout language (guarantee G4):
 *
 *   - if the string exists in the layout language, it is measured as-is;
 *   - if it is missing, the fallback text is measured with the TARGET
 *     language's expansion budget (expansionFactor relative to the source
 *     language) multiplied into the advance width, so a panel sized today
 *     still fits the translation that arrives tomorrow.
 */
import {
  ALL_LANGS,
  LANGUAGES,
  lstr,
  type Callout,
  type InstructionDoc,
  type IllustrationKind,
  type LangCode,
  type LString,
  type ScriptFamily,
} from '@atlas/core';
import { BODY_FONT_MM, CAPTION_FONT_MM, measureText, r2 } from './measure.js';

/* ------------------------- layout constants ------------------------- */

/** A figure may never be laid out narrower than this (mm). */
export const MIN_FIGURE_WIDTH_MM = 38;

export const PANEL_PAD_MM = 3;
export const PANEL_INNER_GAP_MM = 2;
/** Step-number chip (square), top reading corner of the panel. */
export const STEP_CHIP_MM = 8;

/** Minimum chip width (icon-only callouts: warning, bare zoom/no). */
export const CALLOUT_W_MM = 12;
export const CALLOUT_H_MM = 6;
export const CALLOUT_GAP_MM = 2;
/**
 * Fixed chrome of a text-bearing chip, mirroring the print renderer's chip
 * CSS (4.5 icon + 1.4 icon gap + 2×1.4 padding + borders). Text width is
 * measured and added on top, so chips never clip their labels.
 */
export const CALLOUT_CHROME_MM = 8.6;

/** Footer strip reserved for the page number, below the flow area. */
export const FOOTER_H_MM = 6;
export const FOOTER_GAP_MM = 2;
export const PAGE_NUMBER_W_MM = 44;

/** Inventory grid cell (pictogram + id + xqty + name). */
export const CELL_W_MM = 26;
export const CELL_H_MM = 22;
export const CELL_GAP_MM = 2;
export const GRID_PAD_MM = 3;

/** Tools row icon cell. */
export const TOOL_W_MM = 18;
export const TOOL_H_MM = 12;

export const WARNING_MIN_H_MM = 10;
export const WARNING_PAD_MM = 2.5;
export const WARNING_ICON_W_MM = 10;

/** Default figure aspect (width / height) per illustration kind. */
export const ASPECT_DEFAULTS: Record<IllustrationKind, number> = {
  exploded: 4 / 3,
  action: 1,
  detail: 1,
  placeholder: 4 / 3,
};

/* ----------------------- language resolution ----------------------- */

/** A string resolved for layout plus how it must be measured. */
export interface MeasuredLString {
  /** The text actually shown (layout language, else fallback). */
  text: string;
  /** Script family of the language the text came from. */
  script: ScriptFamily;
  /** Expansion multiplier to apply to advance widths when measuring. */
  expansion: number;
}

/**
 * Resolve an LString for layout under `lang`. When the string is missing in
 * `lang`, the fallback text is returned but flagged to be measured at the
 * target language's expansion budget: expansionFactor(lang) over
 * expansionFactor(source), both defined relative to English.
 */
export function resolveMeasured(
  s: LString | undefined,
  lang: LangCode,
  fallback: LangCode,
): MeasuredLString {
  const target = LANGUAGES[lang];
  const text = lstr(s, lang, fallback);
  if (!s || text === '') return { text: '', script: target.script, expansion: 1 };
  if (s[lang] !== undefined) return { text, script: target.script, expansion: 1 };
  let source: LangCode = fallback;
  if (s[fallback] === undefined) {
    for (const code of ALL_LANGS) {
      if (s[code] !== undefined) {
        source = code;
        break;
      }
    }
  }
  const src = LANGUAGES[source];
  return { text, script: src.script, expansion: target.expansionFactor / src.expansionFactor };
}

/* --------------------------- block specs --------------------------- */

export interface StepBlockSpec {
  stepId: string;
  /** 1-based step number (Step.index). */
  number: number;
  /** Width / height of the figure box. */
  figureAspect: number;
  /** Caption resolved via lstr (empty string = wordless step). */
  captionText: string;
  captionScript: ScriptFamily;
  captionExpansion: number;
  /** Desired width of each callout chip, in callout order (text measured). */
  calloutWidthsMm: number[];
  minFigureWidthMm: number;
}

/**
 * Desired chip width for one callout: icon-only kinds use the fixed minimum;
 * text-bearing kinds (count, measure, noted zoom/no) measure their label so
 * the chip can never clip it. Capping to the panel's inner width happens in
 * the packer, which knows the span.
 */
export function calloutWidthMm(c: Callout, lang: LangCode, fallback: LangCode): number {
  let text: MeasuredLString | undefined;
  switch (c.kind) {
    case 'count':
      text = { text: `×${c.qty}`, script: 'latin', expansion: 1 };
      break;
    case 'measure':
      text = resolveMeasured(c.text, lang, fallback);
      break;
    case 'zoom':
    case 'no':
      text = c.note ? resolveMeasured(c.note, lang, fallback) : undefined;
      break;
    case 'warning':
      text = undefined;
      break;
  }
  if (!text || text.text === '') return CALLOUT_W_MM;
  const m = measureText(text.text, text.script, CAPTION_FONT_MM, Number.POSITIVE_INFINITY, text.expansion);
  return r2(Math.max(CALLOUT_W_MM, CALLOUT_CHROME_MM + m.widthMm));
}

export interface WarningBarSpec {
  warningId: string;
  text: MeasuredLString;
}

export interface DocBlocks {
  cover: boolean;
  warningBars: WarningBarSpec[];
  partIds: string[];
  toolIds: string[];
  steps: StepBlockSpec[];
}

/** Build the abstract block list for (doc, lang). Pure. */
export function buildBlocks(
  doc: InstructionDoc,
  lang: LangCode,
  options: { cover: boolean; inventory: boolean },
): DocBlocks {
  const fallback = doc.defaultLanguage;
  const warningBars = doc.warnings.map((w) => ({
    warningId: w.id,
    text: resolveMeasured(w.text, lang, fallback),
  }));
  const steps = doc.steps.map((s): StepBlockSpec => {
    const cap = resolveMeasured(s.text, lang, fallback);
    const declared = s.illustration.aspect;
    const figureAspect =
      declared !== undefined && declared > 0 ? declared : ASPECT_DEFAULTS[s.illustration.kind];
    return {
      stepId: s.id,
      number: s.index,
      figureAspect,
      captionText: cap.text,
      captionScript: cap.script,
      captionExpansion: cap.expansion,
      calloutWidthsMm: s.callouts.map((c) => calloutWidthMm(c, lang, fallback)),
      minFigureWidthMm: MIN_FIGURE_WIDTH_MM,
    };
  });
  return {
    cover: options.cover,
    warningBars,
    partIds: options.inventory ? doc.parts.map((p) => p.id) : [],
    toolIds: options.inventory ? doc.tools.map((t) => t.id) : [],
    steps,
  };
}

/* ------------------------- furniture sizing ------------------------ */

/** Cover block height for a given flow height, clamped to sane bounds. */
export function coverHeightMm(flowHMm: number): number {
  return r2(Math.min(flowHMm, Math.min(90, Math.max(40, flowHMm * 0.3))));
}

/** Warning bar height: icon + measured text + padding, capped to one page. */
export function warningBarHeightMm(text: MeasuredLString, flowWMm: number, flowHMm: number): number {
  const textW = Math.max(1, flowWMm - WARNING_ICON_W_MM - 3 * WARNING_PAD_MM);
  const m = measureText(text.text, text.script, BODY_FONT_MM, textW, text.expansion);
  return r2(Math.min(flowHMm, Math.max(WARNING_MIN_H_MM, m.heightMm + 2 * WARNING_PAD_MM)));
}

export interface GridChunk<T> {
  ids: T[];
  heightMm: number;
}

/**
 * Chunk part ids into inventory-grid blocks, each guaranteed to fit a page
 * (flow height). Cell geometry is fixed; renderers draw the cells.
 */
export function partsGridChunks(partIds: string[], flowWMm: number, flowHMm: number): GridChunk<string>[] {
  return chunkGrid(partIds, flowWMm, flowHMm, CELL_W_MM, CELL_H_MM, CELL_GAP_MM, GRID_PAD_MM);
}

/** Chunk tool ids into tools-row blocks (wraps to more rows when needed). */
export function toolsRowChunks(toolIds: string[], flowWMm: number, flowHMm: number): GridChunk<string>[] {
  return chunkGrid(toolIds, flowWMm, flowHMm, TOOL_W_MM, TOOL_H_MM, CELL_GAP_MM, GRID_PAD_MM);
}

function chunkGrid(
  ids: string[],
  flowWMm: number,
  flowHMm: number,
  cellW: number,
  cellH: number,
  gap: number,
  pad: number,
): GridChunk<string>[] {
  if (ids.length === 0) return [];
  const cols = Math.max(1, Math.floor((flowWMm - 2 * pad + gap) / (cellW + gap)));
  const maxRows = Math.max(1, Math.floor((flowHMm - 2 * pad + gap) / (cellH + gap)));
  const perChunk = cols * maxRows;
  const chunks: GridChunk<string>[] = [];
  for (let i = 0; i < ids.length; i += perChunk) {
    const slice = ids.slice(i, i + perChunk);
    const rows = Math.ceil(slice.length / cols);
    chunks.push({ ids: slice, heightMm: r2(2 * pad + rows * cellH + (rows - 1) * gap) });
  }
  return chunks;
}

/* --------------------------- span widths --------------------------- */

/** Width in mm of a panel spanning `span` of `columns` grid columns. */
export function spanWidthMm(span: number, columns: number, flowWMm: number, gapMm: number): number {
  const colW = (flowWMm - (columns - 1) * gapMm) / columns;
  return span * colW + (span - 1) * gapMm;
}

/** Natural figure width for a span: panel width minus horizontal padding. */
export function naturalFigureWidthMm(
  span: number,
  columns: number,
  flowWMm: number,
  gapMm: number,
): number {
  return spanWidthMm(span, columns, flowWMm, gapMm) - 2 * PANEL_PAD_MM;
}
