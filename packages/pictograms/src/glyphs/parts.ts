/**
 * Hardware and panel glyphs: the physical pieces an inventory grid lists.
 * Boards are drawn in a light isometric view; fasteners face-on. All geometry
 * lives in the 24 × 24 glyph box.
 */
import { accent, circle, glyphRoot, line, path, rect, type GlyphGenerator } from '../primitives.js';

/** Isometric furniture board with visible thickness. */
export const panel: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    accent([path('M3 9 L13 4 L21 8 L11 13 Z')]),
    path('M3 9 L13 4 L21 8 L11 13 Z'),
    path('M3 9 V12 L11 16 L21 11 V8'),
    line(11, 13, 11, 16),
  ]);

/** Long, thin shelf board — flatter and wider than a structural panel. */
export const shelfBoard: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    accent([path('M2 12 L8 8.5 L22 11.5 L16 15 Z')]),
    path('M2 12 L8 8.5 L22 11.5 L16 15 Z'),
    path('M2 12 V14.5 L16 17.5 L22 14 V11.5'),
    line(16, 15, 16, 17.5),
  ]);

/** Wood screw: domed head with drive slot, tapered threaded shaft. */
export const screw: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    rect(9, 3.5, 6, 3, { rx: 1 }),
    line(10.5, 5, 13.5, 5),
    path('M10.3 6.5 V17.5 L12 20.5 L13.7 17.5 V6.5'),
    line(10.3, 9, 13.7, 10),
    line(10.3, 12, 13.7, 13),
    line(10.3, 15, 13.7, 16),
  ]);

/** Machine bolt: hex head, straight threaded shaft. */
export const bolt: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    accent([path('M9 3.8 L15 3.8 L17.4 6 L15 8.2 L9 8.2 L6.6 6 Z')]),
    path('M9 3.8 L15 3.8 L17.4 6 L15 8.2 L9 8.2 L6.6 6 Z'),
    path('M10 8.2 V20 H14 V8.2'),
    line(10, 11, 14, 11.8),
    line(10, 14, 14, 14.8),
    line(10, 17, 14, 17.8),
  ]);

/** Hex nut, face-on, with threaded bore. */
export const nut: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    accent([path('M20 12 L16 18.9 L8 18.9 L4 12 L8 5.1 L16 5.1 Z')]),
    path('M20 12 L16 18.9 L8 18.9 L4 12 L8 5.1 L16 5.1 Z'),
    circle(12, 12, 3.4),
  ]);

/** Flat washer: plain annulus. */
export const washer: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [circle(12, 12, 8), circle(12, 12, 3.2)]);

/** Cam-lock fitting: the classic circle with a drive slot and entry notch. */
export const camLock: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    accent([circle(12, 12, 7.5)]),
    circle(12, 12, 7.5),
    line(7, 12, 17, 12),
    line(12, 19.5, 12, 22),
  ]);

/** Wooden dowel pin: horizontal cylinder with chamfered ends. */
export const dowel: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M5.5 9.5 H18.5 Q20 9.5 20 12 Q20 14.5 18.5 14.5 H5.5 Q4 14.5 4 12 Q4 9.5 5.5 9.5 Z'),
    line(7.5, 9.5, 7.5, 14.5),
    line(16.5, 9.5, 16.5, 14.5),
  ]);

/** L-bracket with two screw holes. */
export const bracket: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M5 4.5 H9.5 V14.5 H19.5 V19 H5 Z'),
    circle(7.25, 8.5, 1.2),
    circle(15.5, 16.75, 1.2),
  ]);

/** Open tube/pipe section, standing upright. */
export const tube: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M8.5 5 A3.5 1.6 0 1 1 15.5 5 A3.5 1.6 0 1 1 8.5 5 Z'),
    line(8.5, 5, 8.5, 19),
    line(15.5, 5, 15.5, 19),
    path('M8.5 19 A3.5 1.6 0 0 0 15.5 19'),
  ]);
