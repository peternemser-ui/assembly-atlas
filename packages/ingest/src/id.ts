import type { LangCode, LString } from '@atlas/core';

/**
 * Build a kebab-case document id from arbitrary title text.
 *
 * The core validator requires `/^[a-z0-9][a-z0-9-]*$/`, so every importer
 * funnels inferred ids through here. Diacritics are stripped via NFKD
 * decomposition (combining marks dropped); every other non-alphanumeric run
 * collapses to a single dash. An input with no usable characters falls back
 * to a stable default so imports stay deterministic.
 */
export function slugify(input: string, fallback = 'imported-doc'): string {
  const lower = input.normalize('NFKD').toLowerCase();
  let out = '';
  let pendingDash = false;
  for (const ch of lower) {
    const isAlnum = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9');
    if (isAlnum) {
      if (pendingDash && out.length > 0) out += '-';
      out += ch;
      pendingDash = false;
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    // Combining marks produced by NFKD (e.g. the acute in "é") vanish
    // silently; they are part of a letter we already kept.
    if (code >= 0x0300 && code <= 0x036f) continue;
    pendingDash = true;
  }
  return out.length > 0 ? out : fallback;
}

/**
 * Wrap plain text as an LString in one language (importers default to the
 * document's default language). Kept as a helper so no importer builds the
 * record shape by hand.
 */
export function lstring(text: string, lang: LangCode = 'en'): LString {
  const s: LString = {};
  s[lang] = text;
  return s;
}
