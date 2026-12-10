import { describe, expect, it } from 'vitest';
import {
  type InstructionDoc,
  countMissingTranslations,
  hashValue,
  canonicalJson,
  lstr,
  validateDoc,
} from '@atlas/core';

function minimalDoc(): InstructionDoc {
  return {
    schemaVersion: 1,
    id: 'test-doc',
    meta: { title: { en: 'Test document' } },
    languages: ['en'],
    defaultLanguage: 'en',
    parts: [{ id: 'P1', name: { en: 'Panel' }, qty: 2 }],
    tools: [{ id: 'T1', name: { en: 'Screwdriver' } }],
    warnings: [{ id: 'W1', level: 'caution', text: { en: 'Two people recommended' } }],
    steps: [
      {
        id: 's1',
        index: 1,
        text: { en: 'Attach the panels' },
        usesParts: [{ partId: 'P1', qty: 2 }],
        usesTools: ['T1'],
        warnings: ['W1'],
        illustration: { kind: 'action', actors: [{ ref: { kind: 'part', partId: 'P1' } }], arrows: [] },
        callouts: [{ kind: 'count', partId: 'P1', qty: 2 }],
      },
    ],
  };
}

describe('validateDoc', () => {
  it('accepts a minimal valid document', () => {
    const report = validateDoc(minimalDoc());
    expect(report.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it('rejects broken part references', () => {
    const doc = minimalDoc();
    doc.steps[0]!.usesParts[0]!.partId = 'NOPE';
    const report = validateDoc(doc);
    expect(report.ok).toBe(false);
    expect(report.issues.some((i) => i.message.includes('unknown part "NOPE"'))).toBe(true);
  });

  it('rejects over-consumption of inventory', () => {
    const doc = minimalDoc();
    doc.steps[0]!.usesParts[0]!.qty = 3; // inventory has 2
    const report = validateDoc(doc);
    expect(report.ok).toBe(false);
  });

  it('rejects out-of-order step indices', () => {
    const doc = minimalDoc();
    doc.steps[0]!.index = 2;
    expect(validateDoc(doc).ok).toBe(false);
  });

  it('requires default-language text', () => {
    const doc = minimalDoc();
    doc.meta.title = { de: 'Nur Deutsch' };
    const report = validateDoc(doc);
    expect(report.ok).toBe(false);
    expect(report.issues.some((i) => i.path === 'meta.title')).toBe(true);
  });

  it('warns (not errors) on missing translations for declared languages', () => {
    const doc = minimalDoc();
    doc.languages = ['en', 'de'];
    const report = validateDoc(doc);
    expect(report.ok).toBe(true);
    expect(report.issues.some((i) => i.severity === 'warning' && i.message.includes('"de"'))).toBe(true);
    expect(countMissingTranslations(doc, 'de')).toBeGreaterThan(0);
  });
});

describe('lstr', () => {
  it('resolves with fallback chain', () => {
    expect(lstr({ en: 'Shelf', de: 'Regal' }, 'de', 'en')).toBe('Regal');
    expect(lstr({ en: 'Shelf' }, 'de', 'en')).toBe('Shelf');
    expect(lstr(undefined, 'de', 'en')).toBe('');
  });
});

describe('deterministic hashing', () => {
  it('is independent of key insertion order', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
    expect(hashValue({ b: 1, a: 2 })).toBe(hashValue({ a: 2, b: 1 }));
  });

  it('changes when content changes', () => {
    expect(hashValue(minimalDoc())).not.toBe(hashValue({ ...minimalDoc(), id: 'other-doc' }));
  });

  it('is stable for the reference document', () => {
    const h1 = hashValue(minimalDoc());
    const h2 = hashValue(minimalDoc());
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{8}$/);
  });
});
