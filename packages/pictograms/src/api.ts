/**
 * Public contract of the pictogram library — the wordless visual language.
 *
 * Everything is procedural SVG: parametric generator functions, no binary
 * assets, no external images. Output is a self-contained <svg> string with
 * currentColor strokes so both editions (print, interactive, light/dark)
 * restyle it with CSS alone.
 */
import type { Illustration, InstructionDoc, LangCode } from '@atlas/core';

export interface RenderOpts {
  lang: LangCode;
  /** Fallback language for any labelled callout content. */
  fallback: LangCode;
  /** Rendered width in px for raster-ish consumers; SVG stays resolution-independent. */
  width?: number;
  /** Stroke width in scene units. Default 1.1. */
  strokeWidth?: number;
}

/** Render one step/substep scene (actors, arrows, zoom) to an <svg> string. */
export type RenderIllustrationFn = (
  illustration: Illustration,
  doc: InstructionDoc,
  opts: RenderOpts,
) => string;

/** Render a single named pictogram (for inventory grids, tool rows, UI chips). */
export type RenderPictogramFn = (name: string, opts?: { size?: number; strokeWidth?: number }) => string;

/** All builtin pictogram names (stable, kebab-case). */
export type ListPictogramsFn = () => string[];

/**
 * Builtin set, v1 (the renderer must cover all of these):
 * panel, shelf-board, screw, bolt, nut, washer, cam-lock, dowel, bracket,
 * allen-key, screwdriver-ph, screwdriver-flat, wrench, hammer, drill,
 * hand-press, hand-hold, two-people, no-hammer, pencil, tape-measure,
 * warning-triangle, check, cross, phone-help, box-open, clock,
 * arrow-assemble, magnet-sensor, tube, clamp
 */
export const BUILTIN_PICTOGRAMS = [
  'panel', 'shelf-board', 'screw', 'bolt', 'nut', 'washer', 'cam-lock', 'dowel', 'bracket',
  'allen-key', 'screwdriver-ph', 'screwdriver-flat', 'wrench', 'hammer', 'drill',
  'hand-press', 'hand-hold', 'two-people', 'no-hammer', 'pencil', 'tape-measure',
  'warning-triangle', 'check', 'cross', 'phone-help', 'box-open', 'clock',
  'arrow-assemble', 'magnet-sensor', 'tube', 'clamp',
] as const;

export type BuiltinPictogram = (typeof BUILTIN_PICTOGRAMS)[number];
