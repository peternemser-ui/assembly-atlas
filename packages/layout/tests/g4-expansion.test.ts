/**
 * G4 — a document declaring all ten languages with content authored only in
 * English must lay out violation-free in every declared language: missing
 * strings are measured at each language's expansion budget (German's +35%
 * included), so the panels sized here already fit the future translations.
 */
import { describe, expect, it } from 'vitest';
import { ALL_LANGS } from '@atlas/core';
import { layoutDocument, pageSpec } from '../src/index.js';
import { makeDoc } from './helpers.js';

describe('G4: expansion-proof layouts', () => {
  const doc = makeDoc(10, { languages: [...ALL_LANGS], warnings: true });

  for (const lang of ALL_LANGS) {
    it(`A4, 2 columns, lang=${lang}: zero violations`, () => {
      const res = layoutDocument(doc, lang, pageSpec('A4'), { columns: 2 });
      expect(res.lang).toBe(lang);
      expect(res.violations).toEqual([]);
      for (const fill of res.stats.fillRatios) expect(fill).toBeLessThanOrEqual(1);
    });

    it(`A5, 2 columns, lang=${lang}: zero violations`, () => {
      const res = layoutDocument(doc, lang, pageSpec('A5'), { columns: 2 });
      expect(res.violations).toEqual([]);
    });
  }
});
