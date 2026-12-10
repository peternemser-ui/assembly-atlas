import { describe, expect, it } from 'vitest';
import { t, UI_CATALOGS } from '@atlas/i18n';

describe('t', () => {
  it('looks up the requested language and interpolates {params}', () => {
    expect(t('en', 'doc.stepOf', { n: 2, total: 10 })).toBe('Step 2 of 10');
    expect(t('de', 'doc.stepOf', { n: 2, total: 10 })).toBe('Schritt 2 von 10');
    expect(t('zh', 'doc.minutes', { n: 45 })).toBe('45 分钟');
    expect(t('ar', 'doc.pageOf', { n: 3, total: 7 })).toBe('الصفحة 3 من 7');
  });

  it('accepts string parameter values', () => {
    expect(t('en', 'doc.stepOf', { n: 'one', total: 'many' })).toBe('Step one of many');
  });

  it('leaves placeholders without a matching parameter intact', () => {
    expect(t('en', 'doc.stepOf', { n: 1 })).toBe('Step 1 of {total}');
    expect(t('en', 'doc.stepOf')).toBe('Step {n} of {total}');
  });

  it('falls back to English when the language lacks the key', () => {
    // Catalogs ship complete, so simulate a gap and restore it afterwards.
    const fr = UI_CATALOGS.fr;
    const original = fr['common.close'];
    delete fr['common.close'];
    try {
      expect(t('fr', 'common.close')).toBe('Close');
    } finally {
      if (original !== undefined) fr['common.close'] = original;
    }
  });

  it('returns the key itself when no catalog has it, and never throws', () => {
    expect(t('ja', 'nope.missing')).toBe('nope.missing');
    expect(t('ja', 'nope.missing', { n: 1 })).toBe('nope.missing');
  });
});
