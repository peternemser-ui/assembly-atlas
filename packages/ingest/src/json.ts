/**
 * JSON importer — the IR serialized directly.
 *
 * Parsing never throws out of this module: a syntax error becomes a failed
 * ImportResult with one clear issue. A parsed value is coerced structurally
 * (missing collections become empty arrays, missing ids/indices are
 * generated, plain strings are wrapped as LStrings) and every fill is
 * recorded in sourceNotes. Semantic problems — broken references, bad
 * quantities, wrong language codes — are deliberately passed through so
 * validateDoc reports them honestly instead of the importer papering over
 * them.
 *
 * The coercion and failure helpers here are shared by the YAML and PDF
 * importers, which produce the same kind of untrusted structure.
 */
import {
  validateDoc,
  type Callout,
  type InstructionDoc,
  type LangCode,
  type Part,
  type Step,
  type StepPartUse,
  type Substep,
  type Tool,
  type Warning,
  type WarningLevel,
} from '@atlas/core';
import type { ImportResult } from './api.js';
import { lstring, slugify } from './id.js';

export function importJson(source: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(source);
  } catch (e) {
    return failedImport(`JSON parse error: ${errorMessage(e)}`);
  }
  return importStructured(raw);
}

/** Shared tail of the JSON and YAML importers: coerce, validate, report. */
export function importStructured(raw: unknown): ImportResult {
  const notes: string[] = [];
  const doc = coerceDoc(raw, notes);
  return { doc, report: validateDoc(doc), sourceNotes: notes };
}

/** A clear single-issue failure that still satisfies the ImportResult contract. */
export function failedImport(message: string, id = 'imported-doc'): ImportResult {
  return {
    doc: emptyDoc(id),
    report: { ok: false, issues: [{ severity: 'error', path: '$', message }] },
    sourceNotes: [message],
  };
}

export function emptyDoc(id: string): InstructionDoc {
  return {
    schemaVersion: 1,
    id,
    meta: { title: {} },
    languages: ['en'],
    defaultLanguage: 'en',
    parts: [],
    tools: [],
    warnings: [],
    steps: [],
  };
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/* ---------------------------------------------------------------- *
 * Structural coercion
 * ---------------------------------------------------------------- */

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function coerceDoc(raw: unknown, notes: string[]): InstructionDoc {
  if (!isObj(raw)) {
    notes.push('source is not an object — produced an empty document');
    return emptyDoc('imported-doc');
  }

  // Default language first: LString wrapping below depends on it.
  let defaultLanguage: LangCode;
  if (typeof raw.defaultLanguage === 'string') {
    defaultLanguage = raw.defaultLanguage as LangCode; // validator checks the code
  } else {
    defaultLanguage = 'en';
    notes.push('defaultLanguage missing — defaulted to "en"');
  }

  let languages: LangCode[];
  if (Array.isArray(raw.languages)) {
    languages = raw.languages.filter((l): l is LangCode => typeof l === 'string');
    if (languages.length !== raw.languages.length) notes.push('non-string entries dropped from languages[]');
    if (!languages.includes(defaultLanguage)) {
      languages.unshift(defaultLanguage);
      notes.push(`defaultLanguage "${defaultLanguage}" added to languages[]`);
    }
  } else {
    languages = [defaultLanguage];
    if (raw.languages !== undefined) notes.push('languages is not an array — replaced with [defaultLanguage]');
  }

  const ls = (v: unknown, path: string) => coerceLString(v, defaultLanguage, path, notes);

  const metaRaw = isObj(raw.meta) ? raw.meta : {};
  if (!isObj(raw.meta) && raw.meta !== undefined) notes.push('meta is not an object — rebuilt');
  const meta: InstructionDoc['meta'] = { title: ls(metaRaw.title, 'meta.title') ?? {} };
  const subtitle = ls(metaRaw.subtitle, 'meta.subtitle');
  if (subtitle !== undefined) meta.subtitle = subtitle;
  if (typeof metaRaw.productCode === 'string') meta.productCode = metaRaw.productCode;
  if (typeof metaRaw.version === 'string') meta.version = metaRaw.version;
  if (typeof metaRaw.author === 'string') meta.author = metaRaw.author;
  if (typeof metaRaw.created === 'string') meta.created = metaRaw.created;
  if (metaRaw.difficulty !== undefined) meta.difficulty = metaRaw.difficulty as 1 | 2 | 3 | 4 | 5;
  if (typeof metaRaw.durationMin === 'number') meta.durationMin = metaRaw.durationMin;
  if (metaRaw.people !== undefined) meta.people = metaRaw.people as 1 | 2;

  let id: string;
  if (typeof raw.id === 'string') id = raw.id;
  else {
    id = slugify(meta.title[defaultLanguage] ?? '');
    notes.push(`id missing — derived "${id}" from the title`);
  }

  let schemaVersion: 1;
  if (raw.schemaVersion === undefined) {
    schemaVersion = 1;
    notes.push('schemaVersion missing — defaulted to 1');
  } else {
    schemaVersion = raw.schemaVersion as 1; // validator flags anything but 1
  }

  return {
    schemaVersion,
    id,
    meta,
    languages,
    defaultLanguage,
    parts: coerceArray(raw.parts, 'parts', notes, (v, i) => coercePart(v, i, ls, notes)),
    tools: coerceArray(raw.tools, 'tools', notes, (v, i) => coerceTool(v, i, ls, notes)),
    warnings: coerceArray(raw.warnings, 'warnings', notes, (v, i) => coerceWarning(v, i, ls, notes)),
    steps: coerceArray(raw.steps, 'steps', notes, (v, i) => coerceStep(v, i, ls, notes)),
  };
}

type LsFn = (v: unknown, path: string) => InstructionDoc['meta']['title'] | undefined;

function coerceLString(
  v: unknown,
  lang: LangCode,
  path: string,
  notes: string[],
): Partial<Record<LangCode, string>> | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'string') {
    notes.push(`${path}: plain string wrapped as { ${lang} }`);
    return lstring(v, lang);
  }
  if (isObj(v)) return v as Partial<Record<LangCode, string>>;
  notes.push(`${path}: unrecognized value dropped`);
  return undefined;
}

function coerceArray<T>(
  v: unknown,
  path: string,
  notes: string[],
  item: (value: unknown, index: number) => T,
): T[] {
  if (Array.isArray(v)) return v.map(item);
  if (v !== undefined) notes.push(`${path} is not an array — replaced with []`);
  return [];
}

function coercePart(v: unknown, i: number, ls: LsFn, notes: string[]): Part {
  if (!isObj(v)) {
    notes.push(`parts[${i}] is not an object — stubbed`);
    return { id: `P${i + 1}`, name: {}, qty: 1 };
  }
  let id: string;
  if (typeof v.id === 'string') id = v.id;
  else {
    id = `P${i + 1}`;
    notes.push(`parts[${i}].id missing — assigned "${id}"`);
  }
  let qty: number;
  if (typeof v.qty === 'number') qty = v.qty;
  else {
    qty = 1;
    notes.push(`parts[${i}].qty missing — assumed 1`);
  }
  const part: Part = { id, name: ls(v.name, `parts[${i}].name`) ?? {}, qty };
  if (isObj(v.icon)) part.icon = v.icon as unknown as Part['icon'];
  if (typeof v.dims === 'string') part.dims = v.dims;
  return part;
}

function coerceTool(v: unknown, i: number, ls: LsFn, notes: string[]): Tool {
  if (!isObj(v)) {
    notes.push(`tools[${i}] is not an object — stubbed`);
    return { id: `T${i + 1}`, name: {} };
  }
  let id: string;
  if (typeof v.id === 'string') id = v.id;
  else {
    id = `T${i + 1}`;
    notes.push(`tools[${i}].id missing — assigned "${id}"`);
  }
  const tool: Tool = { id, name: ls(v.name, `tools[${i}].name`) ?? {} };
  if (isObj(v.icon)) tool.icon = v.icon as unknown as Tool['icon'];
  if (typeof v.optional === 'boolean') tool.optional = v.optional;
  return tool;
}

function coerceWarning(v: unknown, i: number, ls: LsFn, notes: string[]): Warning {
  if (!isObj(v)) {
    notes.push(`warnings[${i}] is not an object — stubbed`);
    return { id: `W${i + 1}`, level: 'note', text: {} };
  }
  let id: string;
  if (typeof v.id === 'string') id = v.id;
  else {
    id = `W${i + 1}`;
    notes.push(`warnings[${i}].id missing — assigned "${id}"`);
  }
  let level: WarningLevel;
  if (v.level === 'note' || v.level === 'caution' || v.level === 'danger') level = v.level;
  else {
    level = 'note';
    notes.push(`warnings[${i}].level invalid — defaulted to "note"`);
  }
  const warning: Warning = { id, level, text: ls(v.text, `warnings[${i}].text`) ?? {} };
  if (isObj(v.icon)) warning.icon = v.icon as unknown as Warning['icon'];
  return warning;
}

function coerceStep(v: unknown, i: number, ls: LsFn, notes: string[]): Step {
  const placeholder: Step['illustration'] = { kind: 'placeholder', actors: [], arrows: [] };
  if (!isObj(v)) {
    notes.push(`steps[${i}] is not an object — stubbed`);
    return {
      id: `s${i + 1}`,
      index: i + 1,
      usesParts: [],
      usesTools: [],
      warnings: [],
      illustration: placeholder,
      callouts: [],
    };
  }

  let id: string;
  if (typeof v.id === 'string') id = v.id;
  else {
    id = `s${i + 1}`;
    notes.push(`steps[${i}].id missing — assigned "${id}"`);
  }
  let index: number;
  if (typeof v.index === 'number') index = v.index;
  else {
    index = i + 1;
    notes.push(`steps[${i}].index missing — set to ${i + 1}`);
  }

  const usesParts: StepPartUse[] = [];
  if (Array.isArray(v.usesParts)) {
    v.usesParts.forEach((u, j) => {
      if (isObj(u) && typeof u.partId === 'string') {
        usesParts.push({ partId: u.partId, qty: typeof u.qty === 'number' ? u.qty : 1 });
        if (typeof u.qty !== 'number') notes.push(`steps[${i}].usesParts[${j}].qty missing — assumed 1`);
      } else {
        notes.push(`steps[${i}].usesParts[${j}] malformed — dropped`);
      }
    });
  }

  const strings = (value: unknown, path: string): string[] => {
    if (!Array.isArray(value)) return [];
    const kept = value.filter((x): x is string => typeof x === 'string');
    if (kept.length !== value.length) notes.push(`${path}: non-string entries dropped`);
    return kept;
  };

  let illustration: Step['illustration'];
  if (isObj(v.illustration) && typeof v.illustration.kind === 'string') {
    const ill = v.illustration;
    illustration = {
      ...(ill as object),
      kind: ill.kind as Step['illustration']['kind'],
      actors: Array.isArray(ill.actors) ? (ill.actors as Step['illustration']['actors']) : [],
      arrows: Array.isArray(ill.arrows) ? (ill.arrows as Step['illustration']['arrows']) : [],
    };
  } else {
    illustration = placeholder;
    notes.push(`steps[${i}].illustration missing — placeholder used`);
  }

  let callouts: Callout[] = [];
  if (Array.isArray(v.callouts)) {
    callouts = v.callouts.filter((c): c is Callout => isObj(c) && typeof c.kind === 'string');
    if (callouts.length !== v.callouts.length) notes.push(`steps[${i}].callouts: malformed entries dropped`);
  }

  const step: Step = {
    id,
    index,
    usesParts,
    usesTools: strings(v.usesTools, `steps[${i}].usesTools`),
    warnings: strings(v.warnings, `steps[${i}].warnings`),
    illustration,
    callouts,
  };
  const title = ls(v.title, `steps[${i}].title`);
  if (title !== undefined) step.title = title;
  const text = ls(v.text, `steps[${i}].text`);
  if (text !== undefined) step.text = text;
  if (typeof v.estMinutes === 'number') step.estMinutes = v.estMinutes;
  if (Array.isArray(v.substeps)) {
    step.substeps = v.substeps.map((s, j): Substep => {
      if (!isObj(s)) {
        notes.push(`steps[${i}].substeps[${j}] is not an object — stubbed`);
        return { id: `${id}-a${j + 1}` };
      }
      const sub: Substep = { id: typeof s.id === 'string' ? s.id : `${id}-a${j + 1}` };
      const subText = ls(s.text, `steps[${i}].substeps[${j}].text`);
      if (subText !== undefined) sub.text = subText;
      if (isObj(s.illustration)) sub.illustration = s.illustration as unknown as Substep['illustration'];
      return sub;
    });
  }
  return step;
}
