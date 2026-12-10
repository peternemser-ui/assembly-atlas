/**
 * HTML importer — saved instruction web pages.
 *
 * Real pages bury the useful content in navigation, promos, and footers, so
 * this importer works heading-first instead of walking everything:
 *
 *   title  — the first <h1>, else the <title> element.
 *   meta   — the first <dl>: dt/dd pairs matched loosely by key
 *            (difficulty, time/duration, people).
 *   parts  — the first <table> or <ul> after a heading whose text contains
 *            "parts" (or a common translation), stopping at the next heading.
 *   steps  — the first <ol> after a heading containing "steps" / "assembly" /
 *            "instructions" (or a translation); a <ul> nested inside an <li>
 *            becomes that step's substeps.
 *
 * Every heuristic decision is recorded in sourceNotes. Web pages carry no
 * scene data, so all imported steps get placeholder illustrations.
 */
import { parse } from 'parse5';
import type { DefaultTreeAdapterMap } from 'parse5';
import {
  validateDoc,
  type DocMeta,
  type InstructionDoc,
  type Part,
  type Step,
  type Substep,
} from '@atlas/core';
import type { ImportResult } from './api.js';
import { lstring, slugify } from './id.js';
import { parseIntStrict } from './markdown.js';

type P5Node = DefaultTreeAdapterMap['node'];
type P5Element = DefaultTreeAdapterMap['element'];
type P5TextNode = DefaultTreeAdapterMap['textNode'];

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

/** Heading words that introduce a parts inventory, across the ten target languages. */
const PARTS_WORDS = [
  'parts', 'hardware', 'included', "what's in the box",
  'teile', 'lieferumfang', 'piezas', 'pièces', 'peças', 'componentes', 'composants',
  'детали', 'комплект', '部品', '部件', '零件', 'パーツ', 'भाग', 'सामग्री', 'الأجزاء', 'قطع',
];

/** Heading words that introduce the step sequence. */
const STEPS_WORDS = [
  'steps', 'assembly', 'instructions', 'montage', 'aufbau', 'anleitung',
  'montaje', 'instrucciones', 'montagem', 'instruções', 'сборка', 'монтаж',
  '组装', '安装', '組み立て', '手順', 'निर्देश', 'التجميع', 'التعليمات',
];

export function importHtml(source: string, opts?: { id?: string }): ImportResult {
  const notes: string[] = [];
  const document = parse(source);
  const flat: P5Element[] = [];
  flatten(document, flat);

  // ---- title ----
  let title = '';
  const h1 = flat.find((el) => el.tagName === 'h1');
  if (h1 !== undefined) {
    title = textOf(h1);
    notes.push('title taken from the first <h1>');
  } else {
    const titleEl = flat.find((el) => el.tagName === 'title');
    if (titleEl !== undefined) {
      title = textOf(titleEl);
      notes.push('no <h1> found — title taken from the <title> element');
    } else {
      notes.push('no <h1> or <title> found — document has no title');
    }
  }

  const meta: DocMeta = { title: title === '' ? {} : lstring(title) };
  readMetaDl(flat, meta, notes);

  const parts = readParts(flat, notes);
  const steps = readSteps(flat, notes);

  notes.push('content language assumed to be English (en)');
  notes.push('no tool or warning extraction is attempted for HTML sources');

  const doc: InstructionDoc = {
    schemaVersion: 1,
    id: opts?.id ?? slugify(title),
    meta,
    languages: ['en'],
    defaultLanguage: 'en',
    parts,
    tools: [],
    warnings: [],
    steps,
  };
  return { doc, report: validateDoc(doc), sourceNotes: notes };
}

/* ---------------------------------------------------------------- *
 * Tree helpers
 * ---------------------------------------------------------------- */

function isElement(n: P5Node): n is P5Element {
  return 'tagName' in n;
}

/** Pre-order element list; document order drives all "first X after Y" scans. */
function flatten(n: P5Node, out: P5Element[]): void {
  if (isElement(n)) out.push(n);
  if ('childNodes' in n) {
    for (const child of n.childNodes) flatten(child, out);
  }
}

/** Visible text of a subtree, whitespace-collapsed; `skip` prunes child tags. */
function textOf(n: P5Node, skip?: ReadonlySet<string>): string {
  let raw = '';
  const visit = (node: P5Node): void => {
    if (isElement(node)) {
      if (node.tagName === 'script' || node.tagName === 'style') return;
      if (skip !== undefined && skip.has(node.tagName)) return;
      for (const child of node.childNodes) visit(child);
      return;
    }
    if (node.nodeName === '#text') {
      raw += (node as P5TextNode).value;
      return;
    }
    if ('childNodes' in node) for (const child of node.childNodes) visit(child);
  };
  visit(n);
  return raw.replace(/\s+/g, ' ').trim();
}

function isHeading(el: P5Element): boolean {
  return HEADINGS.has(el.tagName);
}

function findHeading(flat: P5Element[], words: string[]): number {
  for (let i = 0; i < flat.length; i++) {
    const el = flat[i];
    if (el === undefined || !isHeading(el)) continue;
    const text = textOf(el).toLowerCase();
    if (words.some((w) => text.includes(w))) return i;
  }
  return -1;
}

/** First element with one of `tags` after index `from`, stopping at the next heading. */
function findAfter(flat: P5Element[], from: number, tags: string[]): P5Element | undefined {
  for (let i = from + 1; i < flat.length; i++) {
    const el = flat[i];
    if (el === undefined) continue;
    if (isHeading(el)) return undefined;
    if (tags.includes(el.tagName)) return el;
  }
  return undefined;
}

function descendants(el: P5Element, tag: string): P5Element[] {
  const all: P5Element[] = [];
  flatten(el, all);
  return all.filter((e) => e !== el && e.tagName === tag);
}

function childElements(el: P5Element, tag: string): P5Element[] {
  return el.childNodes.filter((n): n is P5Element => isElement(n) && n.tagName === tag);
}

/** First integer appearing anywhere in a string ("2 / 5" → 2), else undefined. */
function firstInt(s: string): number | undefined {
  let digits = '';
  for (const ch of s) {
    if (ch >= '0' && ch <= '9') digits += ch;
    else if (digits !== '') break;
  }
  return digits === '' ? undefined : Number(digits);
}

/* ---------------------------------------------------------------- *
 * Section readers
 * ---------------------------------------------------------------- */

function readMetaDl(flat: P5Element[], meta: DocMeta, notes: string[]): void {
  const dl = flat.find((el) => el.tagName === 'dl');
  if (dl === undefined) return;
  let key = '';
  for (const node of dl.childNodes) {
    if (!isElement(node)) continue;
    if (node.tagName === 'dt') key = textOf(node).toLowerCase();
    else if (node.tagName === 'dd' && key !== '') {
      const value = textOf(node);
      const n = firstInt(value);
      if (key.includes('difficult') && n !== undefined && n >= 1 && n <= 5) {
        meta.difficulty = n as 1 | 2 | 3 | 4 | 5;
        notes.push(`difficulty ${n} read from <dl> entry "${key}"`);
      } else if ((key.includes('time') || key.includes('duration')) && n !== undefined) {
        meta.durationMin = n;
        notes.push(`duration ${n} read from <dl> entry "${key}" (unit assumed to be minutes)`);
      } else if ((key.includes('people') || key.includes('person')) && (n === 1 || n === 2)) {
        meta.people = n;
        notes.push(`people ${n} read from <dl> entry "${key}"`);
      }
      key = '';
    }
  }
}

function readParts(flat: P5Element[], notes: string[]): Part[] {
  const at = findHeading(flat, PARTS_WORDS);
  if (at === -1) {
    notes.push('no parts heading found — no parts imported');
    return [];
  }
  const headingEl = flat[at];
  const headingText = headingEl === undefined ? '' : textOf(headingEl);
  const container = findAfter(flat, at, ['table', 'ul']);
  if (container === undefined) {
    notes.push(`parts heading "${headingText}" found, but no table or list follows it`);
    return [];
  }
  if (container.tagName === 'table') {
    notes.push(`parts read from the table after heading "${headingText}"`);
    return partsFromTable(container, notes);
  }
  notes.push(`parts read from the list after heading "${headingText}"`);
  return partsFromList(container, notes);
}

function partsFromTable(table: P5Element, notes: string[]): Part[] {
  const parts: Part[] = [];
  for (const row of descendants(table, 'tr')) {
    const headerCells = childElements(row, 'th');
    if (headerCells.length > 0) continue; // header row
    const texts = childElements(row, 'td').map((td) => textOf(td));
    if (texts.every((t) => t === '')) continue;

    // Heuristic: the first all-digits cell is the quantity, the first other
    // non-empty cell is the name, and a later cell containing a digit is a
    // dimension note.
    let qty = 1;
    let qtyIdx = -1;
    for (let i = 0; i < texts.length; i++) {
      const n = parseIntStrict(texts[i] ?? '');
      if (n !== undefined && n >= 1) {
        qty = n;
        qtyIdx = i;
        break;
      }
    }
    let name = '';
    let nameIdx = -1;
    for (let i = 0; i < texts.length; i++) {
      if (i === qtyIdx) continue;
      const t = texts[i] ?? '';
      if (t !== '') {
        name = t;
        nameIdx = i;
        break;
      }
    }
    if (name === '') {
      notes.push('parts table row with no readable name skipped');
      continue;
    }
    if (qtyIdx === -1) notes.push(`part "${name}": no quantity cell — assumed 1`);
    let dims: string | undefined;
    for (let i = nameIdx + 1; i < texts.length; i++) {
      if (i === qtyIdx) continue;
      const t = texts[i] ?? '';
      if (t !== '' && firstInt(t) !== undefined) {
        dims = t;
        break;
      }
    }
    const part: Part = { id: `P${parts.length + 1}`, name: lstring(name), qty };
    if (dims !== undefined) part.dims = dims;
    parts.push(part);
  }
  notes.push('part ids P1… assigned by table row order');
  return parts;
}

function partsFromList(ul: P5Element, notes: string[]): Part[] {
  const parts: Part[] = [];
  for (const li of childElements(ul, 'li')) {
    const text = textOf(li);
    if (text === '') continue;
    const { qty, name, explicit } = parseQtyText(text);
    if (!explicit) notes.push(`part "${name}": no quantity prefix — assumed 1`);
    parts.push({ id: `P${parts.length + 1}`, name: lstring(name), qty });
  }
  notes.push('part ids P1… assigned by list order');
  return parts;
}

/** "4x Side panel" / "4 × Side panel" → qty + name. */
function parseQtyText(text: string): { qty: number; name: string; explicit: boolean } {
  const toks = text.split(' ');
  const first = (toks[0] ?? '').toLowerCase();
  if (first.endsWith('x') || first.endsWith('×')) {
    const n = parseIntStrict(first.slice(0, -1));
    if (n !== undefined && n >= 1) return { qty: n, name: toks.slice(1).join(' ').trim(), explicit: true };
  }
  const n = parseIntStrict(first);
  const second = (toks[1] ?? '').toLowerCase();
  if (n !== undefined && n >= 1 && (second === 'x' || second === '×')) {
    return { qty: n, name: toks.slice(2).join(' ').trim(), explicit: true };
  }
  return { qty: 1, name: text, explicit: false };
}

function readSteps(flat: P5Element[], notes: string[]): Step[] {
  const at = findHeading(flat, STEPS_WORDS);
  if (at === -1) {
    notes.push('no steps heading found — no steps imported');
    return [];
  }
  const headingEl = flat[at];
  const headingText = headingEl === undefined ? '' : textOf(headingEl);
  const ol = findAfter(flat, at, ['ol']);
  if (ol === undefined) {
    notes.push(`steps heading "${headingText}" found, but no ordered list follows it`);
    return [];
  }
  notes.push(`steps read from the first <ol> after heading "${headingText}"`);

  const steps: Step[] = [];
  for (const li of childElements(ol, 'li')) {
    const index = steps.length + 1;
    const text = textOf(li, new Set(['ul', 'ol']));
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

    const nested = descendants(li, 'ul')[0];
    if (nested !== undefined) {
      const substeps: Substep[] = [];
      for (const subLi of childElements(nested, 'li')) {
        const subText = textOf(subLi);
        if (subText === '') continue;
        const sub: Substep = { id: `s${index}-a${substeps.length + 1}` };
        sub.text = lstring(subText);
        substeps.push(sub);
      }
      if (substeps.length > 0) {
        step.substeps = substeps;
        notes.push(`step ${index}: nested list imported as ${substeps.length} substep(s)`);
      }
    }
    steps.push(step);
  }
  notes.push(`${steps.length} step(s) imported with placeholder illustrations (web pages carry no scene data)`);
  notes.push('steps are not linked to parts — the mapping is not recoverable from prose');
  return steps;
}
