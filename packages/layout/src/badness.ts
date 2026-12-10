/**
 * The badness score the optimizer minimizes. Lower is better; zero is a
 * perfectly filled, naturally scaled, consistently spanned layout.
 *
 * Scored terms:
 *  - page waste        (1 - fill)^2 * 100           per page
 *  - scale deviation   ((1 - figureScale) * 40)^2   per step with scale < 1
 *  - span inconsistency 4 per adjacent same-page step pair whose spans differ
 *  - page-count pressure 2 per page beyond ceil(steps / 6)
 *
 * Deliberately NOT scored: orphans and overflow. Those are not trade-offs —
 * a placement that splits a step from its callouts (G2) or escapes the
 * content box (G1) is rejected during packing as impossible. When literally
 * no placement exists at minimum figure scale, the engine emits an
 * `unplaceable` violation instead of producing a bad page.
 */

/** Waste for one page given its content-box fill ratio (0..1). */
export function wasteScore(fillRatio: number): number {
  const f = Math.min(1, Math.max(0, fillRatio));
  return (1 - f) ** 2 * 100;
}

/** Penalty for a figure rendered below its natural size. */
export function scaleDeviation(figureScale: number): number {
  return figureScale < 1 ? ((1 - figureScale) * 40) ** 2 : 0;
}

/** Penalty per adjacent same-page step pair with differing column spans. */
export const SPAN_INCONSISTENCY = 4;

/** Penalty per page beyond the target page count. */
export const PAGE_PRESSURE = 2;

/** Aggregate page-count pressure for a finished layout. */
export function pagePressure(pageCount: number, stepCount: number): number {
  const target = Math.ceil(Math.max(1, stepCount) / 6);
  return Math.max(0, pageCount - target) * PAGE_PRESSURE;
}
