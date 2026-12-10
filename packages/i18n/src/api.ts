/**
 * Public contract of the i18n layer.
 *
 * Two translation surfaces, kept strictly apart:
 *  1. UI chrome strings — the app/print furniture ("Parts", "Step", "Tools",
 *     "Estimated time"…), shipped as complete catalogs for all ten languages.
 *  2. Document content — LStrings inside an InstructionDoc, owned by the
 *     document author; tooling here measures completeness and generates
 *     pseudo-translations for layout stress testing. No machine translation
 *     anywhere by design: catalogs are human-edited files.
 */
import type { InstructionDoc, LangCode } from '@atlas/core';

export interface UiCatalog {
  [key: string]: string;
}

/** Complete catalog per language; key set identical across all ten. */
export type UiCatalogs = Record<LangCode, UiCatalog>;

/** Translate a UI key with {placeholder} interpolation; falls back to `en`. */
export type TFn = (lang: LangCode, key: string, params?: Record<string, string | number>) => string;

export interface PseudoOpts {
  /** Length multiplier applied to default-language strings. Default 1.35 (the German budget). */
  factor?: number;
  /** Wrap text so truncation is visible, e.g. ⟦…⟧. Default true. */
  markers?: boolean;
}

/**
 * Fill EVERY declared language of a doc with pseudo-translations derived from
 * the default language (expanded, marked, and for `ar` reversed-flow test
 * text). Existing human translations are preserved unless `overwrite`.
 */
export type PseudoLocalizeFn = (
  doc: InstructionDoc,
  opts?: PseudoOpts & { overwrite?: boolean },
) => InstructionDoc;

/** Per-language translation completeness, 0..1 (1 = every field translated). */
export type CompletenessFn = (doc: InstructionDoc) => Record<LangCode, number>;
