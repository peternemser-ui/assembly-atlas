/**
 * The ten target languages. Everything language-aware in the system keys off
 * this table: layout (direction, expansion), rendering (script family for
 * text measurement), and the UI language switcher.
 */
export type LangCode =
  | 'en' | 'zh' | 'es' | 'hi' | 'ar' | 'fr' | 'pt' | 'ru' | 'ja' | 'de';

export type ScriptFamily = 'latin' | 'cjk' | 'arabic' | 'devanagari' | 'cyrillic';

export interface LanguageInfo {
  code: LangCode;
  /** Language name in that language (for the switcher). */
  nativeName: string;
  /** Language name in English (for tooling output). */
  englishName: string;
  dir: 'ltr' | 'rtl';
  script: ScriptFamily;
  /**
   * Typical text-length factor relative to English for short instructional
   * strings. Drives the layout engine's expansion stress budget: a panel that
   * fits `en` must also fit `en * factor` for every enabled language.
   */
  expansionFactor: number;
}

export const LANGUAGES: Record<LangCode, LanguageInfo> = {
  en: { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr', script: 'latin', expansionFactor: 1.0 },
  zh: { code: 'zh', nativeName: '中文', englishName: 'Chinese', dir: 'ltr', script: 'cjk', expansionFactor: 0.6 },
  es: { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr', script: 'latin', expansionFactor: 1.2 },
  hi: { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr', script: 'devanagari', expansionFactor: 1.1 },
  ar: { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl', script: 'arabic', expansionFactor: 1.05 },
  fr: { code: 'fr', nativeName: 'Français', englishName: 'French', dir: 'ltr', script: 'latin', expansionFactor: 1.25 },
  pt: { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', dir: 'ltr', script: 'latin', expansionFactor: 1.2 },
  ru: { code: 'ru', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr', script: 'cyrillic', expansionFactor: 1.15 },
  ja: { code: 'ja', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr', script: 'cjk', expansionFactor: 0.65 },
  de: { code: 'de', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr', script: 'latin', expansionFactor: 1.35 },
};

export const ALL_LANGS = Object.keys(LANGUAGES) as LangCode[];

export function isLangCode(x: string): x is LangCode {
  return Object.prototype.hasOwnProperty.call(LANGUAGES, x);
}

/**
 * A localizable string. At minimum the document's default language must be
 * present; other languages are filled by the translation workflow.
 */
export type LString = Partial<Record<LangCode, string>>;

/** Resolve an LString for a language, falling back to the default language. */
export function lstr(s: LString | undefined, lang: LangCode, fallback: LangCode): string {
  if (!s) return '';
  return s[lang] ?? s[fallback] ?? firstValue(s) ?? '';
}

function firstValue(s: LString): string | undefined {
  for (const code of ALL_LANGS) {
    const v = s[code];
    if (v !== undefined) return v;
  }
  return undefined;
}
