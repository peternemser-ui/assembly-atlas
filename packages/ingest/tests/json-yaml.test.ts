import { describe, expect, it } from 'vitest';
import type { InstructionDoc } from '@atlas/core';
import { importJson, importYaml } from '@atlas/ingest';

function validDoc(): InstructionDoc {
  return {
    schemaVersion: 1,
    id: 'field-stool',
    meta: { title: { en: 'Field stool' } },
    languages: ['en'],
    defaultLanguage: 'en',
    parts: [{ id: 'P1', name: { en: 'Leg' }, qty: 3 }],
    tools: [],
    warnings: [],
    steps: [
      {
        id: 's1',
        index: 1,
        text: { en: 'Insert the legs' },
        usesParts: [{ partId: 'P1', qty: 3 }],
        usesTools: [],
        warnings: [],
        illustration: { kind: 'action', actors: [{ ref: { kind: 'part', partId: 'P1' }, count: 3 }], arrows: [] },
        callouts: [],
      },
    ],
  };
}

describe('importJson', () => {
  it('round-trips a valid document', () => {
    const res = importJson(JSON.stringify(validDoc()));
    expect(res.report.ok).toBe(true);
    expect(res.doc).toEqual(validDoc());
  });

  it('returns a failed report for malformed JSON instead of throwing', () => {
    const res = importJson('{"id": "broken",');
    expect(res.report.ok).toBe(false);
    expect(res.report.issues).toHaveLength(1);
    expect(res.report.issues[0]?.message).toContain('JSON parse error');
    expect(res.doc.steps).toEqual([]);
  });

  it('fills structural defaults and records every fill', () => {
    const res = importJson('{"meta":{"title":"Plain string title"},"steps":[{"text":"Do the thing"}]}');
    expect(res.doc.schemaVersion).toBe(1);
    expect(res.doc.defaultLanguage).toBe('en');
    expect(res.doc.languages).toEqual(['en']);
    expect(res.doc.id).toBe('plain-string-title');
    expect(res.doc.meta.title.en).toBe('Plain string title');
    expect(res.doc.steps[0]?.id).toBe('s1');
    expect(res.doc.steps[0]?.index).toBe(1);
    expect(res.doc.steps[0]?.text?.en).toBe('Do the thing');
    expect(res.doc.steps[0]?.illustration.kind).toBe('placeholder');
    expect(res.doc.parts).toEqual([]);
    expect(res.sourceNotes.length).toBeGreaterThan(0);
    expect(res.report.ok).toBe(true);
  });

  it('passes semantic errors through to the validator instead of repairing them', () => {
    const doc = validDoc();
    doc.steps[0]!.usesParts[0]!.partId = 'NOPE';
    const res = importJson(JSON.stringify(doc));
    expect(res.report.ok).toBe(false);
    expect(res.report.issues.some((i) => i.message.includes('unknown part "NOPE"'))).toBe(true);
  });
});

describe('importYaml', () => {
  it('imports a hand-written YAML document', () => {
    const src = [
      'id: field-stool',
      'defaultLanguage: en',
      'meta:',
      '  title:',
      '    en: Field stool',
      'steps:',
      '  - text:',
      '      en: Insert the legs',
      '',
    ].join('\n');
    const res = importYaml(src);
    expect(res.report.ok).toBe(true);
    expect(res.doc.id).toBe('field-stool');
    expect(res.doc.steps).toHaveLength(1);
    expect(res.doc.steps[0]?.text?.en).toBe('Insert the legs');
    expect(res.doc.steps[0]?.illustration.kind).toBe('placeholder');
  });

  it('returns a failed report for malformed YAML instead of throwing', () => {
    // A block sequence cannot follow a mapping at the same level.
    const res = importYaml('key: value\n- broken list item\n');
    expect(res.report.ok).toBe(false);
    expect(res.report.issues).toHaveLength(1);
    expect(res.report.issues[0]?.message).toContain('YAML parse error');
  });

  it('handles a non-mapping YAML source gracefully', () => {
    const res = importYaml('just a scalar');
    expect(res.report.ok).toBe(false);
    expect(res.sourceNotes.some((n) => n.includes('not an object'))).toBe(true);
    expect(res.doc.steps).toEqual([]);
  });
});
