/**
 * Standalone pictogram rendering for inventory grids, tool rows and UI chips.
 */
import { BUILTIN_PICTOGRAMS, type ListPictogramsFn, type RenderPictogramFn } from './api.js';
import { fmt, resetIds } from './primitives.js';
import { getGlyph, unknownPictogramError } from './registry.js';

/** Default stroke width in glyph units — a 2px feel at the native 24px size. */
const DEFAULT_STROKE = 1.8;

export const renderPictogram: RenderPictogramFn = (name, opts) => {
  resetIds();
  const gen = getGlyph(name);
  if (!gen) throw unknownPictogramError(name);
  const size = opts?.size ?? 24;
  const strokeWidth = opts?.strokeWidth ?? DEFAULT_STROKE;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${fmt(size)}" height="${fmt(size)}"` +
    ` class="aa-pictogram aa-pictogram-${name}" role="img">${gen({ strokeWidth })}</svg>`
  );
};

export const listPictograms: ListPictogramsFn = () => [...BUILTIN_PICTOGRAMS];
