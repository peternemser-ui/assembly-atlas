/**
 * Sign glyphs: warnings, confirmations, prohibitions, and wayfinding marks.
 * Prohibition rings and slashes stay currentColor — consumers restyle them
 * (e.g. safety red) with CSS.
 */
import { accent, circle, fmt, glyphRoot, line, path, rect, text, type GlyphGenerator } from '../primitives.js';

/** Warning triangle with exclamation mark. */
export const warningTriangle: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M12 4 L21 19.5 H3 Z'),
    line(12, 9.5, 12, 14),
    // Near-zero-length stroke with round caps renders the exclamation dot.
    line(12, 16.5, 12, 16.6),
  ]);

/** Confirmation check mark. */
export const check: GlyphGenerator = (o) => glyphRoot(o.strokeWidth, [path('M5 13 L10 18 L19 7')]);

/** Rejection cross. */
export const cross: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [line(7, 7, 17, 17), line(17, 7, 7, 17)]);

/** "Do not hammer": hammer under the prohibition circle-slash. */
export const noHammer: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    rect(6.5, 7.5, 8, 3.2, { rx: 0.8 }),
    line(10.8, 10.7, 14.2, 17, { 'stroke-width': fmt(o.strokeWidth * 1.5) }),
    circle(12, 12, 9.2, { 'stroke-width': fmt(o.strokeWidth * 1.3) }),
    line(5.5, 5.5, 18.5, 18.5, { 'stroke-width': fmt(o.strokeWidth * 1.3) }),
  ]);

/** Assistance line: handset plus a speech bubble carrying a question mark. */
export const phoneHelp: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path(
      'M4 12.5 Q4 10.5 6 10.5 H7.3 Q8.1 10.5 8.3 11.3 L8.9 13.3 Q9.1 14.1 8.5 14.6 L7.5 15.4 ' +
        'Q8.6 17.9 11.1 19 L11.9 18 Q12.4 17.4 13.2 17.6 L15.2 18.2 Q16 18.4 16 19.2 V20.5 ' +
        'Q16 22.5 14 22.5 Q4 21.5 4 12.5 Z',
    ),
    path('M12.5 2.5 H20 Q21.5 2.5 21.5 4 V8 Q21.5 9.5 20 9.5 H16 L13.5 12 V9.5 H12.5 Q11 9.5 11 8 V4 Q11 2.5 12.5 2.5 Z'),
    text(16.25, 7.9, '?', { 'font-size': 5.2, 'text-anchor': 'middle', fill: 'currentColor', stroke: 'none' }),
  ]);

/** Bold block chevron arrow: "assemble in this direction". */
export const arrowAssemble: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    accent([path('M4 9.5 H13 V5 L21 12 L13 19 V14.5 H4 Z')]),
    path('M4 9.5 H13 V5 L21 12 L13 19 V14.5 H4 Z'),
  ]);
