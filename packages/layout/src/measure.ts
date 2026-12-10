/**
 * Text measurement without a DOM.
 *
 * The layout engine runs in Node and in workers where no font metrics exist,
 * yet guarantee G1 (no block ever escapes the page content box) depends on
 * knowing how much room a run of text needs BEFORE any renderer touches it.
 * We therefore measure with per-script-family AVERAGE advance widths,
 * expressed in em units and calibrated for short instructional vocabulary,
 * with a safety factor folded into every advance:
 *
 *   advanceMm(script, size) = ADVANCE_EM[script][role] * fontMm * MEASURE_SAFETY
 *
 * MEASURE_SAFETY = 1.10 bakes a ±10% tolerance into the table: a real glyph
 * run whose average width drifts up to 10% above the table value still fits
 * the measured box, so the line count computed here is an upper bound on the
 * lines a conforming renderer will set. The cost of the approximation is
 * only slack (boxes up to ~10% roomier than strictly necessary), never
 * overflow — the correct side to err on, and load-bearing for G1. Renderers
 * whose fonts exceed the table average by more than 10% are out of contract.
 *
 * Wrapping per script family:
 *  - cjk: character wrap (an inter-character break is always legal);
 *  - all others, Arabic included: greedy word wrap on whitespace, with a
 *    hard character break only when a single word is wider than the column.
 *
 * Line height is a fixed LINE_HEIGHT_EM. Everything in this module is a pure
 * function of its arguments — identical inputs give identical metrics on
 * every platform (G5).
 */
import type { ScriptFamily } from '@atlas/core';

export interface TextMetrics {
  /** Number of wrapped lines (0 for empty text). */
  lines: number;
  /** Width of the widest line in mm (never exceeds the given max width). */
  widthMm: number;
  /** Total text height in mm (lines x line height). */
  heightMm: number;
}

/** Safety factor folded into every advance width (the ±10% tolerance). */
export const MEASURE_SAFETY = 1.1;

/** Line height in em units. */
export const LINE_HEIGHT_EM = 1.4;

/** Body text size in mm (warning bars, cover meta). */
export const BODY_FONT_MM = 3.2;

/** Caption text size in mm (step captions, callout labels). */
export const CAPTION_FONT_MM = 2.8;

/**
 * Average advance width in em per script family, one column per text role.
 * The caption column is slightly wider because relative letter spacing grows
 * as optical size shrinks. CJK is full-width fixed pitch by design.
 */
const ADVANCE_EM: Record<ScriptFamily, { body: number; caption: number }> = {
  latin: { body: 0.5, caption: 0.52 },
  cyrillic: { body: 0.55, caption: 0.57 },
  devanagari: { body: 0.54, caption: 0.56 },
  arabic: { body: 0.47, caption: 0.49 },
  cjk: { body: 1, caption: 1 },
};

/** Font sizes at or above this threshold use the body advance column. */
const BODY_SIZE_THRESHOLD_MM = 3.0;

/** Round onto the 0.01 mm grid every emitted coordinate lives on. */
export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Average advance width in mm for one character of `script` at `fontMm`.
 * `expansion` scales the advance; the engine passes a language's expansion
 * budget here when it measures fallback text standing in for a missing
 * translation (guarantee G4).
 */
export function advanceMm(script: ScriptFamily, fontMm: number, expansion = 1): number {
  const column = fontMm >= BODY_SIZE_THRESHOLD_MM ? 'body' : 'caption';
  return ADVANCE_EM[script][column] * fontMm * MEASURE_SAFETY * expansion;
}

/**
 * Measure a text run wrapped into a column of `maxWidthMm`.
 * Greedy wrap: words (or characters for cjk) are placed left to right and a
 * line breaks as soon as the next unit would not fit. Deterministic.
 */
export function measureText(
  text: string,
  script: ScriptFamily,
  fontMm: number,
  maxWidthMm: number,
  expansion = 1,
): TextMetrics {
  const trimmed = text.trim();
  if (trimmed === '') return { lines: 0, widthMm: 0, heightMm: 0 };

  const adv = advanceMm(script, fontMm, expansion);
  const lineHeightMm = fontMm * LINE_HEIGHT_EM;
  const maxChars = Math.max(1, Math.floor(maxWidthMm / adv));

  if (script === 'cjk') {
    // Character wrap: whitespace carries no meaning for the average model.
    const chars = Math.max(1, Array.from(trimmed.replace(/\s+/g, '')).length);
    const lines = Math.ceil(chars / maxChars);
    const widest = Math.min(chars, maxChars);
    return { lines, widthMm: r2(widest * adv), heightMm: r2(lines * lineHeightMm) };
  }

  // Word wrap (latin, cyrillic, devanagari, arabic).
  const words = trimmed.split(/\s+/);
  let lines = 1;
  let lineLen = 0; // characters on the current (open) line
  let widest = 0;
  for (const word of words) {
    const wlen = Array.from(word).length;
    if (wlen > maxChars) {
      // Hard break: the word alone is wider than the column.
      if (lineLen > 0) {
        widest = Math.max(widest, lineLen);
        lines++;
        lineLen = 0;
      }
      let rest = wlen;
      while (rest > maxChars) {
        widest = Math.max(widest, maxChars);
        lines++;
        rest -= maxChars;
      }
      lineLen = rest;
      continue;
    }
    const needed = lineLen === 0 ? wlen : lineLen + 1 + wlen; // +1 for the space
    if (needed > maxChars) {
      widest = Math.max(widest, lineLen);
      lines++;
      lineLen = wlen;
    } else {
      lineLen = needed;
    }
  }
  widest = Math.max(widest, lineLen);
  return { lines, widthMm: r2(widest * adv), heightMm: r2(lines * lineHeightMm) };
}
