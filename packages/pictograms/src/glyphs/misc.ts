/**
 * Remaining glyphs: packaging, duration, and electronics.
 */
import { circle, glyphRoot, line, path, type GlyphGenerator } from '../primitives.js';

/** Opened shipping carton with raised flaps. */
export const boxOpen: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M4.5 10.5 L12 13.5 L19.5 10.5 V17.5 L12 20.5 L4.5 17.5 Z'),
    line(12, 13.5, 12, 20.5),
    path('M4.5 10.5 L7.5 5 L12 7'),
    path('M19.5 10.5 L16.5 5 L12 7'),
  ]);

/** Clock face for estimated duration. */
export const clock: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    circle(12, 12, 8.5),
    line(12, 4.3, 12, 5.5),
    line(19.7, 12, 18.5, 12),
    line(12, 19.7, 12, 18.5),
    line(4.3, 12, 5.5, 12),
    line(12, 12, 12, 7.2),
    line(12, 12, 15, 10.4),
  ]);

/** Magnet sensor: cylinder pod with field arcs above. */
export const magnetSensor: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M8 15.5 A4 1.7 0 1 1 16 15.5 A4 1.7 0 1 1 8 15.5 Z'),
    line(8, 15.5, 8, 19.8),
    line(16, 15.5, 16, 19.8),
    path('M8 19.8 A4 1.7 0 0 0 16 19.8'),
    path('M8.9 11.2 A4.4 4.4 0 0 1 15.1 11.2'),
    path('M6.9 9.1 A7.2 7.2 0 0 1 17.1 9.1'),
    path('M5 7 A9.9 9.9 0 0 1 19 7'),
  ]);
