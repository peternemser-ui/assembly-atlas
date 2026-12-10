/**
 * Markdown / plain-text importer.
 *
 * Implements the authoring convention documented in docs/import-formats.md:
 *
 *   # Title
 *   > difficulty: 2 | duration: 25min | people: 1
 *   One optional subtitle paragraph.
 *
 *   ## Parts      - 4x Side panel (P1) [panel] — M6 × 40 mm
 *   ## Tools      - Allen key 2.5 mm (T1) [allen-key]   (optional: prefix marks optional tools)
 *   ## Warnings   - caution: Keep fingers clear. (W1)
 *   ## Steps      1. Do the thing. {parts: P1 x2} {tools: T1} {warn: W1} {scene: exploded panel}
 *                    - zoom: close-up note
 *
 * The parser is a deliberate line-based state machine — no markdown library,
 * no regular expressions. Each line is classified once (heading, meta,
 * list item, ordered item, continuation) and handed to the current section.
 * Unknown constructs are never fatal: they are skipped and recorded in
 * sourceNotes so the import can be audited.
 */
import {
  validateDoc,
  type DocMeta,
  type IllustrationKind,
  type InstructionDoc,
  type Part,
  type SceneActor,
  type Step,
  type StepPartUse,
  type Tool,
  type Warning,
  type WarningLevel,
} from '@atlas/core';
import type { ImportResult } from './api.js';
import { lstring, slugify } from './id.js';

type Section = 'preamble' | 'parts' | 'tools' | 'warnings' | 'steps' | 'unknown';

export function importMarkdown(source: string, opts?: { id?: string }): ImportResult {
  const notes: string[] = [];
  const parts: Part[] = [];
  const tools: Tool[] = [];
  const warnings: Warning[] = [];
  const steps: Step[] = [];
  const meta: DocMeta = { title: {} };

  let titleSet = false;
  let subtitleSet = false;
  let section: Section = 'preamble';
  let currentStep: Step | undefined;

  for (const rawLine of splitLines(source)) {
    const line = rawLine.trim();
    if (line === '') continue;
    const indented = rawLine.startsWith(' ') || rawLine.startsWith('\t');

    // ---- headings drive the state machine ----
    if (line.startsWith('## ')) {
      const name = line.slice(3).trim().toLowerCase();
      if (name === 'parts') section = 'parts';
      else if (name === 'tools') section = 'tools';
      else if (name === 'warnings') section = 'warnings';
      else if (name === 'steps') section = 'steps';
      else {
        section = 'unknown';
        notes.push(`unknown section "## ${line.slice(3).trim()}" skipped`);
      }
      currentStep = undefined;
      continue;
    }
    if (line.startsWith('# ')) {
      if (titleSet) notes.push(`extra top-level heading skipped: "${line}"`);
      else {
        meta.title = lstring(line.slice(2).trim());
        titleSet = true;
      }
      continue;
    }
    if (line.startsWith('#')) {
      notes.push(`unsupported heading skipped: "${line}"`);
      continue;
    }

    switch (section) {
      case 'preamble': {
        if (line.startsWith('>')) {
          parseMetaLine(line.slice(1).trim(), meta, notes);
        } else if (line.startsWith('- ')) {
          notes.push(`list item before any section skipped: "${line}"`);
        } else if (!subtitleSet) {
          meta.subtitle = lstring(line);
          subtitleSet = true;
        } else {
          notes.push(`extra preamble paragraph skipped: "${line}"`);
        }
        break;
      }
      case 'parts': {
        if (line.startsWith('- ')) parts.push(parsePartLine(line.slice(2).trim(), parts.length + 1, notes));
        else notes.push(`non-list line in Parts skipped: "${line}"`);
        break;
      }
      case 'tools': {
        if (line.startsWith('- ')) tools.push(parseToolLine(line.slice(2).trim(), tools.length + 1, notes));
        else notes.push(`non-list line in Tools skipped: "${line}"`);
        break;
      }
      case 'warnings': {
        if (line.startsWith('- ')) warnings.push(parseWarningLine(line.slice(2).trim(), warnings.length + 1, notes));
        else notes.push(`non-list line in Warnings skipped: "${line}"`);
        break;
      }
      case 'steps': {
        const ordered = parseOrderedLead(line);
        if (!indented && ordered) {
          if (ordered.num !== steps.length + 1) {
            notes.push(`step numbered ${ordered.num} imported as step ${steps.length + 1} (sequence renumbered)`);
          }
          currentStep = buildStep(ordered.rest, steps.length + 1, notes);
          steps.push(currentStep);
        } else if (currentStep !== undefined && indented) {
          handleStepSubLine(line, currentStep, notes);
        } else {
          notes.push(`line outside any step skipped: "${line}"`);
        }
        break;
      }
      case 'unknown':
        // The section heading itself was already recorded; its body is
        // dropped without a note per line to keep sourceNotes readable.
        break;
    }
  }

  if (!titleSet) notes.push('no "# Title" heading found — document has no title');

  const doc: InstructionDoc = {
    schemaVersion: 1,
    id: opts?.id ?? slugify(meta.title.en ?? ''),
    meta,
    languages: ['en'],
    defaultLanguage: 'en',
    parts,
    tools,
    warnings,
    steps,
  };
  return { doc, report: validateDoc(doc), sourceNotes: notes };
}

/* ---------------------------------------------------------------- *
 * Line-level parsers (all hand-rolled, no regular expressions)
 * ---------------------------------------------------------------- */

function splitLines(source: string): string[] {
  const lines = source.split('\n');
  return lines.map((l) => (l.endsWith('\r') ? l.slice(0, -1) : l));
}

/** "2. rest" / "2) rest" → { num, rest }; anything else → undefined. */
function parseOrderedLead(line: string): { num: number; rest: string } | undefined {
  let i = 0;
  while (i < line.length && isDigit(line.charAt(i))) i++;
  if (i === 0) return undefined;
  const sep = line.charAt(i);
  if (sep !== '.' && sep !== ')') return undefined;
  if (line.charAt(i + 1) !== ' ') return undefined;
  return { num: Number(line.slice(0, i)), rest: line.slice(i + 2).trim() };
}

/** "> difficulty: 2 | duration: 25min | people: 1" (the "> " is stripped by the caller). */
function parseMetaLine(body: string, meta: DocMeta, notes: string[]): void {
  for (const rawField of body.split('|')) {
    const field = rawField.trim();
    if (field === '') continue;
    const colon = field.indexOf(':');
    if (colon === -1) {
      notes.push(`meta field without ":" skipped: "${field}"`);
      continue;
    }
    const key = field.slice(0, colon).trim().toLowerCase();
    const value = field.slice(colon + 1).trim().toLowerCase();
    if (key === 'difficulty') {
      const n = parseIntStrict(value);
      if (n !== undefined && n >= 1 && n <= 5) meta.difficulty = n as 1 | 2 | 3 | 4 | 5;
      else notes.push(`meta difficulty "${value}" is not 1–5 — skipped`);
    } else if (key === 'duration') {
      const core = value.endsWith('min') ? value.slice(0, -3).trim() : value;
      const n = parseIntStrict(core);
      if (n !== undefined) meta.durationMin = n;
      else notes.push(`meta duration "${value}" is not "<N>min" — skipped`);
    } else if (key === 'people') {
      const n = parseIntStrict(value);
      if (n === 1 || n === 2) meta.people = n;
      else notes.push(`meta people "${value}" is not 1 or 2 — skipped`);
    } else {
      notes.push(`unknown meta field "${key}" skipped`);
    }
  }
}

/** "- 4x Side panel (P1) [panel] — M6 × 40 mm" (the "- " is stripped by the caller). */
function parsePartLine(body: string, ordinal: number, notes: string[]): Part {
  let rest = body;

  // Dims live after a spaced em dash (en dash tolerated).
  let dims: string | undefined;
  for (const dash of [' — ', ' – ']) {
    const at = rest.indexOf(dash);
    if (at !== -1) {
      dims = rest.slice(at + dash.length).trim();
      rest = rest.slice(0, at).trim();
      break;
    }
  }

  const trailing = takeTrailingGroups(rest);
  rest = trailing.rest;
  const qty = parseQtyPrefix(rest);
  if (!qty.explicit) notes.push(`part "${qty.name}": no "<N>x" quantity prefix — assumed 1`);
  let id = trailing.id;
  if (id === undefined) {
    id = `P${ordinal}`;
    notes.push(`part "${qty.name}": no (id) marker — assigned "${id}"`);
  }

  const part: Part = { id, name: lstring(qty.name), qty: qty.qty };
  if (trailing.icon !== undefined) part.icon = { kind: 'pictogram', name: trailing.icon };
  if (dims !== undefined) part.dims = dims;
  return part;
}

/** "- Allen key 2.5 mm (T1) [allen-key]" with an optional "optional:" prefix. */
function parseToolLine(body: string, ordinal: number, notes: string[]): Tool {
  let rest = body;
  let optional = false;
  if (rest.toLowerCase().startsWith('optional:')) {
    optional = true;
    rest = rest.slice('optional:'.length).trim();
  }
  const trailing = takeTrailingGroups(rest);
  let id = trailing.id;
  if (id === undefined) {
    id = `T${ordinal}`;
    notes.push(`tool "${trailing.rest}": no (id) marker — assigned "${id}"`);
  }
  const tool: Tool = { id, name: lstring(trailing.rest) };
  if (trailing.icon !== undefined) tool.icon = { kind: 'pictogram', name: trailing.icon };
  if (optional) tool.optional = true;
  return tool;
}

/** "- caution: Keep the pod away from steel tools. (W1)". Level defaults to "note". */
function parseWarningLine(body: string, ordinal: number, notes: string[]): Warning {
  let rest = body;
  let level: WarningLevel = 'note';
  const colon = rest.indexOf(':');
  if (colon !== -1) {
    const lead = rest.slice(0, colon).trim().toLowerCase();
    if (lead === 'note' || lead === 'caution' || lead === 'danger') {
      level = lead;
      rest = rest.slice(colon + 1).trim();
    }
  }
  if (rest === body) notes.push(`warning ${ordinal}: no level prefix — defaulted to "note"`);

  const trailing = takeTrailingGroups(rest);
  let id = trailing.id;
  if (id === undefined) {
    id = `W${ordinal}`;
    notes.push(`warning ${ordinal}: no (id) marker — assigned "${id}"`);
  }
  const warning: Warning = { id, level, text: lstring(trailing.rest) };
  if (trailing.icon !== undefined) warning.icon = { kind: 'pictogram', name: trailing.icon };
  return warning;
}

/**
 * Strip trailing "(ID)" and "[icon]" groups from a part/tool/warning line.
 * By convention they sit at the end of the line (in either order); an inner
 * parenthetical that is part of the name — "Clamp block (upper) (P2)" —
 * survives because stripping stops at the first group that is not a plain
 * id/icon token or once each slot is filled.
 */
function takeTrailingGroups(input: string): { rest: string; id?: string; icon?: string } {
  let rest = input.trim();
  let id: string | undefined;
  let icon: string | undefined;
  for (let guard = 0; guard < 2; guard++) {
    if (icon === undefined && rest.endsWith(']')) {
      const open = rest.lastIndexOf('[');
      if (open === -1) break;
      const inner = rest.slice(open + 1, -1).trim();
      if (!isIdToken(inner)) break;
      icon = inner;
      rest = rest.slice(0, open).trim();
      continue;
    }
    if (id === undefined && rest.endsWith(')')) {
      const open = rest.lastIndexOf('(');
      if (open === -1) break;
      const inner = rest.slice(open + 1, -1).trim();
      if (!isIdToken(inner)) break;
      id = inner;
      rest = rest.slice(0, open).trim();
      continue;
    }
    break;
  }
  return { rest, id, icon };
}

/* ---------------------------------------------------------------- *
 * Steps
 * ---------------------------------------------------------------- */

function buildStep(rest: string, index: number, notes: string[]): Step {
  const { clean, tags } = extractTags(rest, index, notes);

  const usesParts: StepPartUse[] = [];
  const usesTools: string[] = [];
  const stepWarnings: string[] = [];
  let kind: IllustrationKind = 'placeholder';
  let pictos: string[] = [];
  let sceneSeen = false;

  for (const tag of tags) {
    if (tag.key === 'parts') {
      parsePartsTagValue(tag.value, index, usesParts, notes);
    } else if (tag.key === 'tools') {
      for (const t of splitTrim(tag.value, ',')) usesTools.push(t);
    } else if (tag.key === 'warn' || tag.key === 'warnings') {
      for (const w of splitTrim(tag.value, ',')) stepWarnings.push(w);
    } else if (tag.key === 'scene') {
      sceneSeen = true;
      const scene = parseSceneTagValue(tag.value, index, notes);
      kind = scene.kind;
      pictos = scene.pictos;
    } else {
      notes.push(`step ${index}: unknown tag "{${tag.key}: ${tag.value}}" skipped`);
    }
  }
  if (!sceneSeen) notes.push(`step ${index}: no {scene: ...} tag — placeholder illustration`);

  // A declared scene starts from what the step consumes: its parts (with
  // repeat-count badges), then any explicitly listed pictograms.
  const actors: SceneActor[] = [];
  if (kind !== 'placeholder') {
    for (const u of usesParts) {
      const actor: SceneActor = { ref: { kind: 'part', partId: u.partId } };
      if (u.qty > 1) actor.count = u.qty;
      actors.push(actor);
    }
    for (const name of pictos) actors.push({ ref: { kind: 'pictogram', name } });
  }

  const step: Step = {
    id: `s${index}`,
    index,
    usesParts,
    usesTools,
    warnings: stepWarnings,
    illustration: { kind, actors, arrows: [] },
    callouts: [],
  };
  if (clean !== '') step.text = lstring(clean);
  return step;
}

/** Indented lines under an ordered item: "- zoom: ..." or plain continuations. */
function handleStepSubLine(line: string, step: Step, notes: string[]): void {
  if (line.startsWith('- zoom:')) {
    const note = line.slice('- zoom:'.length).trim();
    if (note !== '') step.callouts.push({ kind: 'zoom', note: lstring(note) });
    else step.callouts.push({ kind: 'zoom' });
    return;
  }
  if (line.startsWith('- ')) {
    notes.push(`step ${step.index}: unknown sub-line skipped: "${line}"`);
    return;
  }
  // Plain indented text continues the step sentence.
  const prev = step.text?.en ?? '';
  step.text = lstring(prev === '' ? line : `${prev} ${line}`);
}

/** Pull "{key: value}" groups out of a step line; the remainder is the step text. */
function extractTags(
  text: string,
  stepIndex: number,
  notes: string[],
): { clean: string; tags: { key: string; value: string }[] } {
  const tags: { key: string; value: string }[] = [];
  let clean = '';
  let i = 0;
  while (i < text.length) {
    const ch = text.charAt(i);
    if (ch !== '{') {
      clean += ch;
      i++;
      continue;
    }
    const close = text.indexOf('}', i + 1);
    if (close === -1) {
      notes.push(`step ${stepIndex}: unclosed "{" kept as text`);
      clean += ch;
      i++;
      continue;
    }
    const body = text.slice(i + 1, close);
    const colon = body.indexOf(':');
    if (colon === -1) notes.push(`step ${stepIndex}: tag "{${body}}" has no key — skipped`);
    else tags.push({ key: body.slice(0, colon).trim().toLowerCase(), value: body.slice(colon + 1).trim() });
    i = close + 1;
  }
  return { clean: collapseSpaces(clean), tags };
}

/** "P1 x2, P2" → StepPartUse entries. */
function parsePartsTagValue(value: string, stepIndex: number, out: StepPartUse[], notes: string[]): void {
  for (const entry of splitTrim(value, ',')) {
    const toks = splitWhitespace(entry);
    const partId = toks[0];
    if (partId === undefined) continue;
    let qty = 1;
    if (toks.length > 1) {
      const qtyTok = toks.slice(1).join('').toLowerCase();
      const parsed = qtyTok.startsWith('x') ? parseIntStrict(qtyTok.slice(1)) : undefined;
      if (parsed !== undefined && parsed >= 1) qty = parsed;
      else notes.push(`step ${stepIndex}: bad quantity "${entry}" in {parts} — assumed 1`);
    }
    out.push({ partId, qty });
  }
}

/** "exploded tube clamp" → kind + pictogram actor names. */
function parseSceneTagValue(
  value: string,
  stepIndex: number,
  notes: string[],
): { kind: IllustrationKind; pictos: string[] } {
  const toks = splitWhitespace(value);
  const first = toks[0];
  if (first === 'exploded' || first === 'action' || first === 'detail') {
    return { kind: first, pictos: toks.slice(1) };
  }
  notes.push(`step ${stepIndex}: unknown scene kind "${first ?? ''}" — placeholder used`);
  return { kind: 'placeholder', pictos: [] };
}

/* ---------------------------------------------------------------- *
 * Tiny text utilities shared with the HTML/PDF importers
 * ---------------------------------------------------------------- */

/** Leading "<N>x " (or "<N>× ") quantity prefix used by part lists. */
export function parseQtyPrefix(s: string): { qty: number; name: string; explicit: boolean } {
  const trimmed = s.trim();
  const space = trimmed.indexOf(' ');
  if (space > 0) {
    const tok = trimmed.slice(0, space).toLowerCase();
    const last = tok.charAt(tok.length - 1);
    if (last === 'x' || last === '×') {
      const n = parseIntStrict(tok.slice(0, -1));
      if (n !== undefined && n >= 1) {
        return { qty: n, name: trimmed.slice(space + 1).trim(), explicit: true };
      }
    }
  }
  return { qty: 1, name: trimmed, explicit: false };
}

export function parseIntStrict(s: string): number | undefined {
  if (s.length === 0) return undefined;
  for (const ch of s) if (!isDigit(ch)) return undefined;
  return Number(s);
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isIdToken(s: string): boolean {
  if (s.length === 0) return false;
  for (const ch of s) {
    const ok = (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || isDigit(ch) || ch === '-' || ch === '_';
    if (!ok) return false;
  }
  return true;
}

function splitTrim(s: string, sep: string): string[] {
  return s
    .split(sep)
    .map((p) => p.trim())
    .filter((p) => p !== '');
}

function splitWhitespace(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of s) {
    if (ch === ' ' || ch === '\t') {
      if (cur !== '') {
        out.push(cur);
        cur = '';
      }
    } else cur += ch;
  }
  if (cur !== '') out.push(cur);
  return out;
}

function collapseSpaces(s: string): string {
  let out = '';
  let pendingSpace = false;
  for (const ch of s) {
    if (ch === ' ' || ch === '\t') {
      pendingSpace = out.length > 0;
      continue;
    }
    if (pendingSpace) out += ' ';
    pendingSpace = false;
    out += ch;
  }
  return out;
}
