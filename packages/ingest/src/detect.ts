/**
 * Source-format detection for the import pipeline.
 *
 * Order of evidence:
 *   1. magic bytes — "%PDF-" always wins (binary data must never reach the
 *      text importers);
 *   2. a recognized filename extension, when one is provided;
 *   3. content sniffing on the first few KB: leading "{" or "[" → JSON,
 *      "<" opening a tag → HTML, a "---" document marker or a bare
 *      "key:" first line → YAML;
 *   4. otherwise markdown — the convention is plain-text-friendly, so it is
 *      the safe default.
 */

export type DetectedFormat = 'markdown' | 'json' | 'yaml' | 'html' | 'pdf';

const EXT_MAP: Record<string, DetectedFormat> = {
  md: 'markdown',
  markdown: 'markdown',
  txt: 'markdown',
  json: 'json',
  yaml: 'yaml',
  yml: 'yaml',
  html: 'html',
  htm: 'html',
  pdf: 'pdf',
};

export function detectFormat(source: string | Uint8Array, filename?: string): DetectedFormat {
  if (hasPdfMagic(source)) return 'pdf';

  if (filename !== undefined) {
    const dot = filename.lastIndexOf('.');
    if (dot !== -1) {
      const byExt = EXT_MAP[filename.slice(dot + 1).toLowerCase()];
      if (byExt !== undefined) return byExt;
    }
  }

  const text = typeof source === 'string' ? source.slice(0, 4096) : decodePrefix(source);
  // Strip a UTF-8/UTF-16 byte-order mark before sniffing.
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const trimmed = body.trimStart();

  const first = trimmed.charAt(0);
  if (first === '{' || first === '[') return 'json';
  if (first === '<') {
    const next = trimmed.charAt(1);
    if (next === '!' || next === '?' || next === '/' || isLetter(next)) return 'html';
  }
  if (looksLikeYaml(trimmed)) return 'yaml';
  return 'markdown';
}

function hasPdfMagic(source: string | Uint8Array): boolean {
  if (typeof source === 'string') return source.startsWith('%PDF-');
  const magic = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  if (source.length < magic.length) return false;
  for (let i = 0; i < magic.length; i++) {
    if (source[i] !== magic[i]) return false;
  }
  return true;
}

function decodePrefix(source: Uint8Array): string {
  return new TextDecoder('utf-8').decode(source.slice(0, 4096));
}

/**
 * YAML evidence, judged on the first non-empty line only: a "---" document
 * marker, or a bare "key:" / "key: value" mapping line. Deeper lines are
 * deliberately not consulted — the markdown convention also contains
 * ":"-bearing lines, and the first line separates the two reliably
 * (markdown documents open with "# Title").
 */
function looksLikeYaml(text: string): boolean {
  let firstLine = '';
  for (const raw of text.split('\n')) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    if (line.trim() !== '') {
      firstLine = line;
      break;
    }
  }
  if (firstLine.trimEnd() === '---') return true;
  const colon = firstLine.indexOf(':');
  if (colon <= 0) return false;
  const key = firstLine.slice(0, colon);
  for (const ch of key) {
    const ok = isLetter(ch) || (ch >= '0' && ch <= '9') || ch === '_' || ch === '-' || ch === '.';
    if (!ok) return false;
  }
  const after = firstLine.charAt(colon + 1);
  return after === '' || after === ' ';
}

function isLetter(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z');
}
