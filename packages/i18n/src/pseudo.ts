import type { InstructionDoc, LangCode, LString } from '@atlas/core';
import type { PseudoLocalizeFn } from './api.js';

/**
 * Pseudo-localization for layout stress testing.
 *
 * Every declared language of the document gets a derived string built from
 * the default-language text:
 *   - expanded to at least `factor` × the original length by appending
 *     deterministic ·filler· syllables (default 1.35, the German budget);
 *   - wrapped in ⟦ ⟧ when `markers` is on, so truncation is visible at a
 *     glance in any rendering;
 *   - for `ar`, additionally prefixed with U+200F (RIGHT-TO-LEFT MARK) so the
 *     bidi code paths are exercised without needing real Arabic text.
 *
 * Existing human translations are preserved unless `overwrite` is set. The
 * input document is never mutated; a new document is returned.
 */

const FILLER = ['·lo', '·rem', '·ip', '·sum'] as const;
const RLM = '\u200F'; // RIGHT-TO-LEFT MARK, written as an escape so it stays visible in source.

function expand(base: string, factor: number): string {
  const target = Math.ceil(base.length * factor);
  let out = base;
  for (let i = 0; out.length < target; i++) {
    out += FILLER[i % FILLER.length] ?? FILLER[0];
  }
  return out;
}

function pseudoString(base: string, lang: LangCode, factor: number, markers: boolean): string {
  let s = expand(base, factor);
  if (markers) s = `⟦${s}⟧`;
  if (lang === 'ar') s = RLM + s;
  return s;
}

export const pseudoLocalize: PseudoLocalizeFn = (doc, opts) => {
  const factor = opts?.factor ?? 1.35;
  const markers = opts?.markers ?? true;
  const overwrite = opts?.overwrite ?? false;

  // The IR is plain JSON by construction, so a JSON round-trip is a faithful
  // deep clone and keeps the input untouched.
  const out = JSON.parse(JSON.stringify(doc)) as InstructionDoc;

  const fill = (s: LString | undefined): void => {
    if (!s) return;
    const base = s[out.defaultLanguage];
    if (base === undefined) return;
    for (const lang of out.languages) {
      if (lang === out.defaultLanguage) continue;
      if (s[lang] !== undefined && !overwrite) continue;
      s[lang] = pseudoString(base, lang, factor, markers);
    }
  };

  // Walk exactly the translatable fields that validation counts.
  fill(out.meta.title);
  fill(out.meta.subtitle);
  out.parts.forEach((p) => fill(p.name));
  out.tools.forEach((tool) => fill(tool.name));
  out.warnings.forEach((w) => fill(w.text));
  out.steps.forEach((step) => {
    fill(step.title);
    fill(step.text);
    step.callouts.forEach((c) => {
      if (c.kind === 'measure') fill(c.text);
      if ((c.kind === 'no' || c.kind === 'zoom') && c.note) fill(c.note);
    });
    step.substeps?.forEach((ss) => fill(ss.text));
  });

  return out;
};
