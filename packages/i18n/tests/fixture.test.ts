import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ALL_LANGS, validateDoc, type InstructionDoc } from '@atlas/core';
import { completeness } from '@atlas/i18n';

const fixturePath = fileURLToPath(
  new URL('../../../fixtures/vinde-bookshelf.json', import.meta.url),
);
const doc = JSON.parse(readFileSync(fixturePath, 'utf8')) as InstructionDoc;

describe('vinde-bookshelf fixture', () => {
  it('declares all ten languages', () => {
    expect([...doc.languages].sort()).toEqual([...ALL_LANGS].sort());
    expect(doc.defaultLanguage).toBe('en');
  });

  it('validates ok with zero errors', () => {
    const report = validateDoc(doc);
    expect(report.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(report.ok).toBe(true);
    // The flagship document should carry no quality warnings either.
    expect(report.issues).toEqual([]);
  });

  it('is fully translated in all ten languages', () => {
    const score = completeness(doc);
    for (const lang of ALL_LANGS) {
      expect(score[lang], lang).toBe(1);
    }
  });

  it('has ten ordered steps', () => {
    expect(doc.steps.length).toBe(10);
    doc.steps.forEach((s, i) => expect(s.index).toBe(i + 1));
  });
});
