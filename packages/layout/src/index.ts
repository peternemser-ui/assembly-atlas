/**
 * @atlas/layout — the layout engine.
 *
 * Public surface: layoutDocument (the LayoutFn of api.ts), the frozen api
 * types, the independent geometry audit, and the measurement/sizing helpers
 * tests build on.
 */
export * from './api.js';
export { layoutDocument } from './engine.js';
export { auditLayout } from './audit.js';
export {
  BODY_FONT_MM,
  CAPTION_FONT_MM,
  LINE_HEIGHT_EM,
  MEASURE_SAFETY,
  advanceMm,
  measureText,
  r2,
  type TextMetrics,
} from './measure.js';
export {
  ASPECT_DEFAULTS,
  MIN_FIGURE_WIDTH_MM,
  buildBlocks,
  naturalFigureWidthMm,
  resolveMeasured,
  spanWidthMm,
  type DocBlocks,
  type MeasuredLString,
  type StepBlockSpec,
  type WarningBarSpec,
} from './blocks.js';
export {
  PAGE_PRESSURE,
  SPAN_INCONSISTENCY,
  pagePressure,
  scaleDeviation,
  wasteScore,
} from './badness.js';
