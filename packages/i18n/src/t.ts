import type { TFn } from './api.js';
import { UI_CATALOGS } from './catalogs/index.js';

/**
 * Translate a UI key. Lookup order: requested language → English → the key
 * itself. Returning the key keeps a missing string visible and greppable
 * instead of throwing inside a render path.
 *
 * `{name}` placeholders are replaced from `params`; a placeholder without a
 * matching parameter is left intact so the omission is visible rather than
 * silently collapsed to an empty string.
 */
export const t: TFn = (lang, key, params) => {
  const template = UI_CATALOGS[lang][key] ?? UI_CATALOGS.en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  );
};
