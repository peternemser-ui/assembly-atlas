import { isLangCode, type LangCode, type LString } from './languages.js';
import type {
  InstructionDoc,
  Step,
  ValidationIssue,
  ValidationReport,
} from './types.js';

/**
 * Structural + referential validation of an InstructionDoc.
 *
 * Errors make a document unusable downstream (broken references, missing
 * required text in the default language, bad ordering). Warnings are quality
 * signals (placeholder illustrations, missing translations for a declared
 * language) that renderers may surface but must tolerate.
 */
export function validateDoc(doc: InstructionDoc): ValidationReport {
  const issues: ValidationIssue[] = [];
  const err = (path: string, message: string) => issues.push({ severity: 'error', path, message });
  const warn = (path: string, message: string) => issues.push({ severity: 'warning', path, message });

  if (doc.schemaVersion !== 1) err('schemaVersion', `unsupported schemaVersion ${String(doc.schemaVersion)}`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(doc.id)) err('id', `doc id "${doc.id}" must be kebab-case`);

  if (!isLangCode(doc.defaultLanguage)) {
    err('defaultLanguage', `unknown language "${String(doc.defaultLanguage)}"`);
  }
  doc.languages.forEach((l, i) => {
    if (!isLangCode(l)) err(`languages[${i}]`, `unknown language "${String(l)}"`);
  });
  if (!doc.languages.includes(doc.defaultLanguage)) {
    err('languages', `defaultLanguage "${doc.defaultLanguage}" missing from languages[]`);
  }
  if (new Set(doc.languages).size !== doc.languages.length) {
    err('languages', 'duplicate language codes');
  }

  requireText(doc.meta.title, 'meta.title', doc, issues);

  // ---- id uniqueness ----
  checkUniqueIds(doc.parts.map((p) => p.id), 'parts', issues);
  checkUniqueIds(doc.tools.map((t) => t.id), 'tools', issues);
  checkUniqueIds(doc.warnings.map((w) => w.id), 'warnings', issues);
  checkUniqueIds(doc.steps.map((s) => s.id), 'steps', issues);

  const partIds = new Set(doc.parts.map((p) => p.id));
  const toolIds = new Set(doc.tools.map((t) => t.id));
  const warningIds = new Set(doc.warnings.map((w) => w.id));

  doc.parts.forEach((p, i) => {
    if (!Number.isInteger(p.qty) || p.qty < 1) err(`parts[${i}].qty`, `qty must be a positive integer, got ${p.qty}`);
    requireText(p.name, `parts[${i}].name`, doc, issues);
  });
  doc.tools.forEach((t, i) => requireText(t.name, `tools[${i}].name`, doc, issues));
  doc.warnings.forEach((w, i) => requireText(w.text, `warnings[${i}].text`, doc, issues));

  // ---- steps ----
  if (doc.steps.length === 0) err('steps', 'document has no steps');
  const seen = new Map<string, number>();
  doc.steps.forEach((s, i) => validateStep(s, i, doc, partIds, toolIds, warningIds, issues));
  doc.steps.forEach((s, i) => {
    if (s.index !== i + 1) err(`steps[${i}].index`, `expected index ${i + 1} (steps must be in order), got ${s.index}`);
    seen.set(s.id, i);
  });

  // ---- part usage accounting (quality signal, not an error) ----
  for (const part of doc.parts) {
    const used = doc.steps
      .flatMap((s) => s.usesParts)
      .filter((u) => u.partId === part.id)
      .reduce((n, u) => n + u.qty, 0);
    if (used === 0) warn(`parts`, `part "${part.id}" is never used by any step`);
    else if (used > part.qty) err(`parts`, `part "${part.id}" used ${used}× but inventory has ${part.qty}`);
  }

  // ---- translation completeness per declared language ----
  for (const lang of doc.languages) {
    if (lang === doc.defaultLanguage) continue;
    const missing = countMissingTranslations(doc, lang);
    if (missing > 0) warn('languages', `language "${lang}" is missing ${missing} translation(s)`);
  }

  return { ok: !issues.some((i) => i.severity === 'error'), issues };
}

function validateStep(
  s: Step,
  i: number,
  doc: InstructionDoc,
  partIds: Set<string>,
  toolIds: Set<string>,
  warningIds: Set<string>,
  issues: ValidationIssue[],
): void {
  const err = (path: string, message: string) => issues.push({ severity: 'error', path, message });
  const warn = (path: string, message: string) => issues.push({ severity: 'warning', path, message });

  s.usesParts.forEach((u, j) => {
    if (!partIds.has(u.partId)) err(`steps[${i}].usesParts[${j}].partId`, `unknown part "${u.partId}"`);
    if (!Number.isInteger(u.qty) || u.qty < 1) err(`steps[${i}].usesParts[${j}].qty`, `qty must be a positive integer`);
  });
  s.usesTools.forEach((t, j) => {
    if (!toolIds.has(t)) err(`steps[${i}].usesTools[${j}]`, `unknown tool "${t}"`);
  });
  s.warnings.forEach((w, j) => {
    if (!warningIds.has(w)) err(`steps[${i}].warnings[${j}]`, `unknown warning "${w}"`);
  });
  for (const actor of s.illustration.actors) {
    if (actor.ref.kind === 'part' && !partIds.has(actor.ref.partId)) {
      err(`steps[${i}].illustration`, `scene references unknown part "${actor.ref.partId}"`);
    }
  }
  s.callouts.forEach((c, j) => {
    if (c.kind === 'count' && !partIds.has(c.partId)) {
      err(`steps[${i}].callouts[${j}]`, `count callout references unknown part "${c.partId}"`);
    }
    if (c.kind === 'warning' && !warningIds.has(c.warningId)) {
      err(`steps[${i}].callouts[${j}]`, `warning callout references unknown warning "${c.warningId}"`);
    }
  });
  if (s.illustration.kind === 'placeholder') {
    warn(`steps[${i}].illustration`, 'placeholder illustration (imported from a text-only source)');
  }
}

function requireText(s: LString | undefined, path: string, doc: InstructionDoc, issues: ValidationIssue[]): void {
  const v = s?.[doc.defaultLanguage];
  if (v === undefined || v.trim() === '') {
    issues.push({ severity: 'error', path, message: `missing text in default language "${doc.defaultLanguage}"` });
  }
}

function checkUniqueIds(ids: string[], path: string, issues: ValidationIssue[]): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) issues.push({ severity: 'error', path, message: `duplicate id "${id}"` });
    seen.add(id);
  }
}

/** Count translatable fields missing a given language. Used by validation and the i18n tooling. */
export function countMissingTranslations(doc: InstructionDoc, lang: LangCode): number {
  let missing = 0;
  const check = (s: LString | undefined) => {
    if (s && s[doc.defaultLanguage] !== undefined && s[lang] === undefined) missing++;
  };
  check(doc.meta.title);
  check(doc.meta.subtitle);
  doc.parts.forEach((p) => check(p.name));
  doc.tools.forEach((t) => check(t.name));
  doc.warnings.forEach((w) => check(w.text));
  doc.steps.forEach((s) => {
    check(s.title);
    check(s.text);
    s.callouts.forEach((c) => {
      if (c.kind === 'measure') check(c.text);
      if ((c.kind === 'no' || c.kind === 'zoom') && c.note) check(c.note);
    });
    s.substeps?.forEach((ss) => check(ss.text));
  });
  return missing;
}
