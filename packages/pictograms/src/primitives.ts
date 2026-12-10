/**
 * Low-level SVG string builders shared by every pictogram and scene renderer.
 *
 * All output is plain strings: deterministic, dependency-free, and
 * self-contained. Strokes are always `currentColor` so both editions (print
 * and interactive, light and dark) restyle the artwork with CSS alone.
 * Generated ids come from a counter that `renderPictogram` and
 * `renderIllustration` reset at the start of every call, so the same input
 * always yields byte-identical markup.
 */

export interface GlyphOptions {
  /** Stroke width in glyph units (glyphs draw inside a 24 × 24 box). */
  strokeWidth: number;
}

/** A parametric pictogram: geometry only, no <svg> wrapper. */
export type GlyphGenerator = (opts: GlyphOptions) => string;

export type Attrs = Record<string, string | number | undefined>;

/** Format a number for SVG output: at most 3 decimals, no -0. */
export function fmt(n: number): string {
  const r = Math.round(n * 1000) / 1000;
  return String(Object.is(r, -0) ? 0 : r);
}

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function attrString(attrs: Attrs): string {
  let out = '';
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined) continue;
    out += ` ${k}="${typeof v === 'number' ? fmt(v) : v}"`;
  }
  return out;
}

/** Build one element; omitting `children` self-closes it. */
export function el(tag: string, attrs: Attrs = {}, children?: string): string {
  const a = attrString(attrs);
  return children === undefined ? `<${tag}${a}/>` : `<${tag}${a}>${children}</${tag}>`;
}

export function path(d: string, attrs: Attrs = {}): string {
  return el('path', { d, ...attrs });
}

export function line(x1: number, y1: number, x2: number, y2: number, attrs: Attrs = {}): string {
  return el('line', { x1, y1, x2, y2, ...attrs });
}

export function circle(cx: number, cy: number, r: number, attrs: Attrs = {}): string {
  return el('circle', { cx, cy, r, ...attrs });
}

export function rect(x: number, y: number, width: number, height: number, attrs: Attrs = {}): string {
  return el('rect', { x, y, width, height, ...attrs });
}

export function text(x: number, y: number, content: string, attrs: Attrs = {}): string {
  return el('text', { x, y, ...attrs }, escapeXml(content));
}

export function group(children: string[], attrs: Attrs = {}): string {
  return el('g', attrs, children.join(''));
}

/**
 * Standard glyph wrapper: rounded, fill-less `currentColor` strokes — the
 * geometric 2px-feel line style every builtin pictogram shares.
 */
export function glyphRoot(strokeWidth: number, children: string[], extra: Attrs = {}): string {
  return group(children, {
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': fmt(strokeWidth),
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    ...extra,
  });
}

/** Filled accent at reduced opacity — the only non-stroke paint glyphs use. */
export function accent(children: string[]): string {
  return group(children, { fill: 'currentColor', opacity: '0.15', stroke: 'none' });
}

/** Ghosted (already-assembled context) actor styling. */
export const GHOST_OPACITY = 0.35;
export const GHOST_DASH = '2 2';

let idCounter = 0;

/** Reset the id counter; called at the start of every render entry point. */
export function resetIds(): void {
  idCounter = 0;
}

/** Next generated id, e.g. nextId('clip') → "aa-clip-1". */
export function nextId(kind: string): string {
  idCounter += 1;
  return `aa-${kind}-${idCounter}`;
}
