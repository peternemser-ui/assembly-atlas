import {
  detectFormat,
  importHtml,
  importJson,
  importMarkdown,
  importPdf,
  importYaml,
} from '@atlas/ingest';
import type { ImportResult } from '@atlas/ingest';

/**
 * Browser-side wiring of the @atlas/ingest importers: a dropped or browsed
 * file routes by extension, pasted text routes through detectFormat. Every
 * failure mode is a value, never an exception — the import panel renders each
 * outcome as a designed state.
 */
export type ImportOutcome =
  | { kind: 'ok'; result: ImportResult; sourceName: string }
  | { kind: 'pdf-unavailable'; sourceName: string }
  | { kind: 'unknown-format'; sourceName: string }
  | { kind: 'read-failed'; sourceName: string; detail: string };

type TextFormat = 'markdown' | 'json' | 'yaml' | 'html';

/** Map a detector token or file extension onto an importer route. */
function normalizeFormat(token: string): TextFormat | 'pdf' | undefined {
  const f = token.toLowerCase();
  if (f === 'md' || f === 'markdown' || f === 'txt' || f === 'text') return 'markdown';
  if (f === 'json') return 'json';
  if (f === 'yaml' || f === 'yml') return 'yaml';
  if (f === 'html' || f === 'htm') return 'html';
  if (f === 'pdf') return 'pdf';
  return undefined;
}

function runTextImport(format: TextFormat, source: string, id?: string): ImportResult {
  switch (format) {
    case 'markdown':
      return importMarkdown(source, { id });
    case 'json':
      return importJson(source);
    case 'yaml':
      return importYaml(source);
    case 'html':
      return importHtml(source, { id });
  }
}

/** Kebab-case a filename into a usable doc id ("Shelf Manual v2.md" → "shelf-manual-v2"). */
export function idFromName(name: string): string {
  const base = name.replace(/\.[^.]*$/, '');
  const id = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return id === '' ? 'imported-doc' : id;
}

export async function importFromFile(file: File): Promise<ImportOutcome> {
  const sourceName = file.name;
  const ext = file.name.includes('.') ? (file.name.split('.').pop() ?? '') : '';
  const byExtension = normalizeFormat(ext);
  try {
    if (byExtension === 'pdf') {
      // pdfjs-dist drives this in the browser. If its worker setup fights the
      // bundler, the importer throws and the panel shows the CLI pathway
      // message instead of taking the whole app down.
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const result = await importPdf(bytes, { id: idFromName(file.name) });
        return { kind: 'ok', result, sourceName };
      } catch {
        return { kind: 'pdf-unavailable', sourceName };
      }
    }
    const text = await file.text();
    const resolved = byExtension ?? normalizeFormat(String(detectFormat(text)));
    if (resolved === undefined || resolved === 'pdf') {
      return { kind: 'unknown-format', sourceName };
    }
    return {
      kind: 'ok',
      result: runTextImport(resolved, text, idFromName(file.name)),
      sourceName,
    };
  } catch (e) {
    return {
      kind: 'read-failed',
      sourceName,
      detail: e instanceof Error ? e.message : String(e),
    };
  }
}

export function importFromText(source: string): ImportOutcome {
  try {
    const resolved = normalizeFormat(String(detectFormat(source)));
    if (resolved === undefined || resolved === 'pdf') {
      return { kind: 'unknown-format', sourceName: '' };
    }
    return { kind: 'ok', result: runTextImport(resolved, source), sourceName: '' };
  } catch (e) {
    return {
      kind: 'read-failed',
      sourceName: '',
      detail: e instanceof Error ? e.message : String(e),
    };
  }
}
