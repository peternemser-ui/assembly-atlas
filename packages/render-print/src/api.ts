/**
 * Public contract of the print renderer.
 *
 * Consumes a LayoutResult (never the doc alone — the layout engine is the
 * single authority on geometry) and emits a self-contained HTML document:
 * inline CSS, inline SVG, zero external requests, one .page element per laid
 * out page at exact mm dimensions. scripts/print-sample.ts drives headless
 * Chromium over it to produce the final PDF.
 */
import type { InstructionDoc } from '@atlas/core';
import type { LayoutResult } from '@atlas/layout';

export interface PrintHtmlOpts {
  /** Document title for the HTML head. */
  title?: string;
  /** Crop marks + page outline for proofing. Default false. */
  proof?: boolean;
}

export type ComposePrintHtmlFn = (
  doc: InstructionDoc,
  layout: LayoutResult,
  opts?: PrintHtmlOpts,
) => string;
