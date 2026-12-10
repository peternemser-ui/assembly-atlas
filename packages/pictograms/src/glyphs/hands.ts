/**
 * Hand and people glyphs: the wordless vocabulary for who does what.
 */
import { circle, glyphRoot, line, path, type GlyphGenerator } from '../primitives.js';

/** Flat hand pressing down, with double press chevrons above. */
export const handPress: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    path('M8 4.5 L12 7.5 L16 4.5'),
    path('M8 8.5 L12 11.5 L16 8.5'),
    path('M5.5 17 Q5.5 14.8 7.7 14.8 H16.3 Q18.5 14.8 18.5 17 V18 Q18.5 20 16.5 20 H7.5 Q5.5 20 5.5 18 Z'),
    line(9.7, 14.8, 9.7, 16.4),
    line(12, 14.8, 12, 16.4),
    line(14.3, 14.8, 14.3, 16.4),
  ]);

/** Cupped hands supporting a held part from below. */
export const handHold: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    circle(12, 8, 3),
    path('M5 11.5 Q5.5 16.5 12 16.5 Q18.5 16.5 19 11.5'),
    line(5, 11.5, 6.8, 9.8),
    line(19, 11.5, 17.2, 9.8),
  ]);

/** Two-person assembly: the duo silhouette. */
export const twoPeople: GlyphGenerator = (o) =>
  glyphRoot(o.strokeWidth, [
    circle(16.5, 8.5, 2),
    path('M12.5 18.5 Q12.5 14 16.5 14 Q20.5 14 20.5 18.5'),
    circle(8.5, 7, 2.4),
    path('M3.5 18.5 Q3.5 13 8.5 13 Q13.5 13 13.5 18.5'),
  ]);
