/**
 * Tool glyphs for the tool row and step headers. Handles and shanks use a
 * heavier stroke multiple of the base width so they keep their weight at any
 * rendered size.
 */
import { accent, circle, fmt, glyphRoot, line, path, rect, type GlyphGenerator } from '../primitives.js';

/** The L-shaped hex key bundled with every flat-pack kit. */
export const allenKey: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M7.5 4.5 V14.5 Q7.5 18.5 11.5 18.5 H19.5', { 'stroke-width': fmt(o.strokeWidth * 2.2) }),
  ]);

/** Phillips screwdriver: handle, shaft, tip, and a "+" drive mark. */
export const screwdriverPh: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    rect(9.3, 2.8, 5.4, 6.4, { rx: 2 }),
    line(12, 9.2, 12, 16.5),
    path('M10.9 16.5 H13.1 L12 20 Z'),
    line(17.5, 16.6, 17.5, 20.4),
    line(15.6, 18.5, 19.4, 18.5),
  ]);

/** Flat screwdriver: same silhouette, blade tip and a "−" drive mark. */
export const screwdriverFlat: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    rect(9.3, 2.8, 5.4, 6.4, { rx: 2 }),
    line(12, 9.2, 12, 17),
    path('M10.9 17 H13.1 V20 H10.9 Z'),
    line(15.6, 18.5, 19.4, 18.5),
  ]);

/** Open-end wrench, jaw up-left, handle down-right. */
export const wrench: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M10.6 4.2 A4.8 4.8 0 1 0 4.2 10.6 L5.9 8.9 A2.2 2.2 0 0 1 8.9 5.9 Z'),
    line(10.8, 10.8, 19, 19, { 'stroke-width': fmt(o.strokeWidth * 2.2) }),
  ]);

/** Mallet-style hammer: solid head, angled handle. */
export const hammer: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    accent([rect(4.5, 5, 12, 4.5, { rx: 1 })]),
    rect(4.5, 5, 12, 4.5, { rx: 1 }),
    line(10.5, 9.5, 16.5, 20, { 'stroke-width': fmt(o.strokeWidth * 2) }),
  ]);

/** Power drill: body, chuck, bit, and pistol grip. */
export const drill: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    rect(4, 7.5, 10.5, 5.5, { rx: 1.2 }),
    path('M14.5 8.5 H17 V12 H14.5'),
    line(17, 10.25, 21, 10.25),
    path('M6.8 13 L6.8 18.3 Q6.8 19.5 8 19.5 H10.2 L9.7 13'),
    line(11.2, 13, 11.2, 14.8),
  ]);

/** C-clamp: frame, pads, and threaded spindle with T-handle. */
export const clamp: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M15 5.5 A7.2 7.2 0 1 0 15 18.5'),
    line(14, 7.8, 18.5, 7.8),
    line(14, 16.2, 18.5, 16.2),
    line(16.2, 16.2, 16.2, 21),
    line(14, 21, 18.4, 21),
  ]);

/** Tape measure: body, reel, and extended tape with end hook. */
export const tapeMeasure: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    rect(3.5, 6.5, 13, 11, { rx: 2.8 }),
    circle(10, 12, 2.2),
    line(16.5, 15, 20.5, 15),
    line(20.5, 13.6, 20.5, 16.4),
  ]);

/** Carpenter's pencil at the marking angle. */
export const pencil: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M4.5 19.5 L5.3 15.9 L15.4 5.8 Q16.1 5.1 16.8 5.8 L18.2 7.2 Q18.9 7.9 18.2 8.6 L8.1 18.7 L4.5 19.5 Z'),
    line(5.3, 15.9, 8.1, 18.7),
    line(13.9, 7.3, 16.7, 10.1),
  ]);
