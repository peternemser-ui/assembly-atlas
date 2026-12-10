/**
 * @atlas/i18n — the translation layer.
 *
 * UI chrome catalogs for all ten languages (human-edited seed files), the `t`
 * lookup with {placeholder} interpolation and English fallback,
 * pseudo-localization for layout stress testing, and per-language document
 * translation completeness.
 */
export * from './api.js';
export { UI_KEYS, type UiKey } from './keys.js';
export { UI_CATALOGS } from './catalogs/index.js';
export { t } from './t.js';
export { pseudoLocalize } from './pseudo.js';
export { completeness } from './completeness.js';
