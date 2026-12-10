/**
 * Public contract of the importers ("bring in old instructions").
 *
 * Every importer produces a validated InstructionDoc or dies trying — the
 * report always comes back, and sourceNotes records every heuristic decision
 * taken (what was inferred, what was dropped) so the user can audit an
 * import instead of silently trusting it.
 */
import type { InstructionDoc, ValidationReport } from '@atlas/core';

export interface ImportResult {
  doc: InstructionDoc;
  report: ValidationReport;
  /** Human-readable notes: inferences, ambiguities, dropped content. */
  sourceNotes: string[];
}

/** Markdown / plain-text step lists following the documented convention (docs/import-formats.md). */
export type ImportMarkdownFn = (source: string, opts?: { id?: string }) => ImportResult;

/** Direct IR as JSON — parse + validate. */
export type ImportJsonFn = (source: string) => ImportResult;

/** Direct IR as YAML — parse + validate. */
export type ImportYamlFn = (source: string) => ImportResult;

/** Saved instruction web pages: headings + ordered lists → steps. */
export type ImportHtmlFn = (source: string, opts?: { id?: string }) => ImportResult;

/**
 * Text-based PDF manuals: extracted text lines → numbered-step segmentation.
 * Best effort by design; scanned/OCR documents are out of scope (roadmap).
 */
export type ImportPdfFn = (data: Uint8Array, opts?: { id?: string }) => Promise<ImportResult>;
