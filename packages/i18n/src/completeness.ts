import {
  ALL_LANGS,
  countMissingTranslations,
  type InstructionDoc,
  type LangCode,
  type LString,
} from '@atlas/core';
import type { CompletenessFn } from './api.js';

/**
 * Count the translatable fields of a document — every LString that carries
 * default-language text. This is the denominator for completeness and mirrors
 * the traversal of `countMissingTranslations` in @atlas/core exactly, so
 * numerator and denominator can never drift apart.
 */
function countTranslatableFields(doc: InstructionDoc): number {
  let total = 0;
  const check = (s: LString | undefined): void => {
    if (s && s[doc.defaultLanguage] !== undefined) total++;
  };
  check(doc.meta.title);
  check(doc.meta.subtitle);
  doc.parts.forEach((p) => check(p.name));
  doc.tools.forEach((tool) => check(tool.name));
  doc.warnings.forEach((w) => check(w.text));
  doc.steps.forEach((step) => {
    check(step.title);
    check(step.text);
    step.callouts.forEach((c) => {
      if (c.kind === 'measure') check(c.text);
      if ((c.kind === 'no' || c.kind === 'zoom') && c.note) check(c.note);
    });
    step.substeps?.forEach((ss) => check(ss.text));
  });
  return total;
}

/**
 * Per-language translation completeness, 0..1. Reported for all ten languages
 * (not only the declared ones) so tooling can show what enabling a new
 * language would cost. The default language is always 1; a document with no
 * translatable fields counts as complete.
 */
export const completeness: CompletenessFn = (doc) => {
  const total = countTranslatableFields(doc);
  const out = {} as Record<LangCode, number>;
  for (const lang of ALL_LANGS) {
    const missing = countMissingTranslations(doc, lang);
    out[lang] = total === 0 ? 1 : (total - missing) / total;
  }
  return out;
};
