import { describe, expect, it } from 'vitest';
import { canonicalJson, type InstructionDoc } from '@atlas/core';
import { pseudoLocalize } from '@atlas/i18n';

/** Minimal structurally-typed document for pseudo-localization checks. */
function makeDoc(): InstructionDoc {
  return {
    schemaVersion: 1,
    id: 'pseudo-sample',
    meta: {
      title: { en: 'Sample product' },
      subtitle: { en: 'A short subtitle' },
    },
    languages: ['en', 'de', 'ar'],
    defaultLanguage: 'en',
    parts: [{ id: 'P1', name: { en: 'Side panel', de: 'Seitenwand' }, qty: 2 }],
    tools: [],
    warnings: [{ id: 'W1', level: 'caution', text: { en: 'Two people.' } }],
    steps: [
      {
        id: 's1',
        index: 1,
        title: { en: 'Attach the panel' },
        text: { en: 'Press firmly.' },
        usesParts: [{ partId: 'P1', qty: 1 }],
        usesTools: [],
        warnings: [],
        illustration: { kind: 'action', actors: [], arrows: [] },
        callouts: [{ kind: 'measure', text: { en: '120 mm' } }],
      },
    ],
  };
}

/** Strip the optional RLM prefix and ⟦ ⟧ markers to get the payload text. */
function inner(s: string): string {
  return s.replace(/^\u200F/, '').replace(/^⟦/, '').replace(/⟧$/, '');
}

describe('pseudoLocalize', () => {
  it('expands default-language text by at least the factor', () => {
    const doc = makeDoc();
    const base = doc.meta.title.en ?? '';
    const out = pseudoLocalize(doc, { factor: 1.35 });
    const de = out.meta.title.de ?? '';
    expect(de.startsWith('⟦')).toBe(true);
    expect(de.endsWith('⟧')).toBe(true);
    expect(inner(de).length).toBeGreaterThanOrEqual(Math.ceil(base.length * 1.35));
    expect(inner(de).startsWith(base)).toBe(true);
  });

  it('prefixes ar strings with a right-to-left mark', () => {
    const out = pseudoLocalize(makeDoc());
    const ar = out.meta.title.ar ?? '';
    expect(ar.startsWith('\u200F')).toBe(true);
    expect(ar.includes('⟦')).toBe(true);
  });

  it('omits markers when disabled', () => {
    const out = pseudoLocalize(makeDoc(), { markers: false });
    const de = out.meta.title.de ?? '';
    expect(de.includes('⟦')).toBe(false);
    expect(de.includes('⟧')).toBe(false);
  });

  it('preserves existing translations unless overwrite is set', () => {
    const kept = pseudoLocalize(makeDoc());
    expect(kept.parts[0]?.name.de).toBe('Seitenwand');

    const replaced = pseudoLocalize(makeDoc(), { overwrite: true });
    expect(replaced.parts[0]?.name.de).not.toBe('Seitenwand');
    expect(replaced.parts[0]?.name.de?.startsWith('⟦')).toBe(true);
  });

  it('fills every declared language on every translatable field', () => {
    const out = pseudoLocalize(makeDoc());
    const step = out.steps[0];
    expect(step?.title?.de).toBeDefined();
    expect(step?.text?.ar).toBeDefined();
    expect(out.warnings[0]?.text.de).toBeDefined();
    const callout = step?.callouts[0];
    if (callout?.kind !== 'measure') throw new Error('expected measure callout');
    expect(callout.text.de).toBeDefined();
    expect(callout.text.ar).toBeDefined();
    // Default language stays untouched.
    expect(out.meta.title.en).toBe('Sample product');
  });

  it('never mutates the input document', () => {
    const doc = makeDoc();
    const before = canonicalJson(doc);
    pseudoLocalize(doc, { overwrite: true });
    expect(canonicalJson(doc)).toBe(before);
  });
});
