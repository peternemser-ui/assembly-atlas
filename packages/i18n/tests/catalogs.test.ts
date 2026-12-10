import { describe, expect, it } from 'vitest';
import { ALL_LANGS } from '@atlas/core';
import { UI_CATALOGS, UI_KEYS } from '@atlas/i18n';

describe('UI catalogs', () => {
  it('declares a duplicate-free key list', () => {
    expect(new Set(UI_KEYS).size).toBe(UI_KEYS.length);
  });

  it('every language has exactly the declared key set', () => {
    const expected = [...UI_KEYS].sort();
    for (const lang of ALL_LANGS) {
      expect(Object.keys(UI_CATALOGS[lang]).sort(), lang).toEqual(expected);
    }
  });

  it('every value is a non-empty string', () => {
    for (const lang of ALL_LANGS) {
      for (const key of UI_KEYS) {
        const value = UI_CATALOGS[lang][key];
        expect(typeof value, `${lang}.${key}`).toBe('string');
        expect(value?.trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });
});
