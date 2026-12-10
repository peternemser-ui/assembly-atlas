/**
 * PDF importer — text-based manuals.
 *
 * Uses the pdfjs legacy build (the Node-compatible entry; no worker thread).
 * Text items arrive as positioned fragments, so lines are reassembled from
 * y-coordinates page by page, then segmented with the same cues a human
 * skims for: a leading title line, a "Parts"/"Hardware" section, and
 * numbered steps ("1.", "1)", "Step 1"). Everything the segmentation cannot
 * claim is recorded in sourceNotes rather than silently dropped.
 *
 * Scanned (image-only) PDFs yield no text items at all; they produce a
 * single-issue failed report instead of a throw. OCR is out of scope.
 */
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { validateDoc, type InstructionDoc, type Part, type Step } from '@atlas/core';
import type { ImportResult } from './api.js';
import { lstring, slugify } from './id.js';
import { errorMessage, failedImport } from './json.js';
import { parseIntStrict, parseQtyPrefix } from './markdown.js';

/** One positioned text fragment from a page. */
interface TextPiece {
  x: number;
  y: number;
  width: number;
  str: string;
}

/** Fragments closer than this (in PDF user-space units) share a line. */
const LINE_TOLERANCE = 2;
/** Horizontal gap (in units) that separates two fragments with a space. */
const WORD_GAP = 1;
/** Cap on "unclaimed line" notes so a dense page cannot flood the report. */
const MAX_DROP_NOTES = 20;

export async function importPdf(data: Uint8Array, opts?: { id?: string }): Promise<ImportResult> {
  let lines: string[];
  try {
    lines = await extractLines(data);
  } catch (e) {
    return failedImport(`PDF parse error: ${errorMessage(e)}`, opts?.id ?? 'imported-pdf');
  }

  if (lines.join('').trim() === '') {
    return failedImport(
      'no extractable text — this appears to be a scanned (image-only) PDF; OCR import is not supported',
      opts?.id ?? 'imported-pdf',
    );
  }

  return segment(lines, opts);
}

/* ---------------------------------------------------------------- *
 * Text extraction
 * ---------------------------------------------------------------- */

async function extractLines(data: Uint8Array): Promise<string[]> {
  // pdfjs transfers (and may detach) the buffer it is handed — give it a copy.
  const pdf = await getDocument({ data: data.slice() }).promise;
  const lines: string[] = [];
  try {
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const pieces: TextPiece[] = [];
      for (const item of content.items) {
        if (!('str' in item) || typeof item.str !== 'string' || item.str === '') continue;
        const tr = item.transform as number[];
        pieces.push({
          x: tr[4] ?? 0,
          y: tr[5] ?? 0,
          width: typeof item.width === 'number' ? item.width : 0,
          str: item.str,
        });
      }
      lines.push(...assembleLines(pieces));
    }
  } finally {
    await pdf.destroy();
  }
  return lines;
}

/** Group fragments into reading-order lines (top of page first, left to right). */
function assembleLines(pieces: TextPiece[]): string[] {
  const sorted = [...pieces].sort((a, b) => (Math.abs(b.y - a.y) > LINE_TOLERANCE ? b.y - a.y : a.x - b.x));
  const lines: string[] = [];
  let current = '';
  let lineY = Number.NaN;
  let lastEnd = Number.NaN;
  for (const piece of sorted) {
    if (Number.isNaN(lineY) || Math.abs(piece.y - lineY) > LINE_TOLERANCE) {
      if (current.trim() !== '') lines.push(current.trim());
      current = piece.str;
      lineY = piece.y;
    } else {
      if (!Number.isNaN(lastEnd) && piece.x - lastEnd > WORD_GAP && !current.endsWith(' ')) current += ' ';
      current += piece.str;
    }
    lastEnd = piece.x + piece.width;
  }
  if (current.trim() !== '') lines.push(current.trim());
  return lines;
}

/* ---------------------------------------------------------------- *
 * Segmentation
 * ---------------------------------------------------------------- */

function segment(lines: string[], opts?: { id?: string }): ImportResult {
  const notes: string[] = [];
  const steps: Step[] = [];
  const partEntries: string[] = [];
  const dropped: string[] = [];
  let title: string | undefined;
  let mode: 'scan' | 'parts' | 'steps' = 'scan';

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '') {
      if (mode === 'parts') mode = 'scan';
      continue;
    }

    const stepLead = parseStepLead(line);
    if (stepLead !== undefined) {
      mode = 'steps';
      const index = steps.length + 1;
      if (stepLead.num !== index) {
        notes.push(`step numbered ${stepLead.num} imported as step ${index} (sequence renumbered)`);
      }
      steps.push(makeStep(index, stepLead.rest));
      continue;
    }

    if (mode !== 'steps') {
      const partsLead = parsePartsLead(line);
      if (partsLead !== undefined) {
        mode = 'parts';
        notes.push(`parts section recognized at line "${line}"`);
        for (const entry of partsLead.inline) partEntries.push(entry);
        continue;
      }
    }

    if (mode === 'parts') {
      partEntries.push(line);
      continue;
    }
    if (mode === 'steps') {
      // A non-numbered line inside the step region is a wrapped continuation.
      const last = steps[steps.length - 1];
      if (last !== undefined) {
        const prev = last.text?.en ?? '';
        last.text = lstring(prev === '' ? line : `${prev} ${line}`);
        continue;
      }
    }
    if (title === undefined) {
      title = line;
      notes.push(`title taken from the first text line: "${line}"`);
      continue;
    }
    dropped.push(line);
  }

  const parts: Part[] = [];
  for (const entry of partEntries) {
    const parsed = parseQtyPrefix(entry);
    if (!parsed.explicit) notes.push(`part "${parsed.name}": no "<N>x" quantity prefix — assumed 1`);
    parts.push({ id: `P${parts.length + 1}`, name: lstring(parsed.name), qty: parsed.qty });
  }
  if (parts.length > 0) notes.push('part ids P1… assigned by order of appearance');

  for (const line of dropped.slice(0, MAX_DROP_NOTES)) {
    notes.push(`unclaimed line dropped: "${line}"`);
  }
  if (dropped.length > MAX_DROP_NOTES) notes.push(`…and ${dropped.length - MAX_DROP_NOTES} more unclaimed line(s)`);

  if (steps.length > 0) {
    notes.push(`${steps.length} step(s) imported with placeholder illustrations (PDF text carries no scene data)`);
    notes.push('steps are not linked to parts — the mapping is not recoverable from flat text');
  }
  notes.push('content language assumed to be English (en)');

  const doc: InstructionDoc = {
    schemaVersion: 1,
    id: opts?.id ?? slugify(title ?? '', 'imported-pdf'),
    meta: { title: title === undefined ? {} : lstring(title) },
    languages: ['en'],
    defaultLanguage: 'en',
    parts,
    tools: [],
    warnings: [],
    steps,
  };
  return { doc, report: validateDoc(doc), sourceNotes: notes };
}

function makeStep(index: number, text: string): Step {
  const step: Step = {
    id: `s${index}`,
    index,
    usesParts: [],
    usesTools: [],
    warnings: [],
    illustration: { kind: 'placeholder', actors: [], arrows: [] },
    callouts: [],
  };
  if (text !== '') step.text = lstring(text);
  return step;
}

/** "1. rest" / "1) rest" / "Step 1: rest" → { num, rest }. */
function parseStepLead(line: string): { num: number; rest: string } | undefined {
  let s = line;
  if (s.toLowerCase().startsWith('step ')) s = s.slice(5).trimStart();
  let i = 0;
  while (i < s.length && s.charAt(i) >= '0' && s.charAt(i) <= '9') i++;
  if (i === 0) return undefined;
  const num = Number(s.slice(0, i));
  let rest = s.slice(i);
  const sep = rest.charAt(0);
  if (sep === '.' || sep === ')' || sep === ':' || sep === '-' || sep === '—') rest = rest.slice(1);
  else if (s === line) return undefined; // bare "3 legs ..." is not a step lead
  return { num, rest: rest.trim() };
}

/** "Parts", "Parts:", "Hardware — ...", "Parts: 3x Leg, 1x Seat" → inline entries. */
function parsePartsLead(line: string): { inline: string[] } | undefined {
  const lower = line.toLowerCase();
  const word = lower.startsWith('parts') ? 'parts' : lower.startsWith('hardware') ? 'hardware' : undefined;
  if (word === undefined) return undefined;
  const after = line.slice(word.length).trimStart();
  if (after === '') return { inline: [] };
  const sep = after.charAt(0);
  if (sep !== ':' && sep !== '—' && sep !== '-') return undefined; // e.g. "Parts organizer" is a title, not a heading
  const body = after.slice(1).trim();
  if (body === '') return { inline: [] };
  return {
    inline: body
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p !== ''),
  };
}
