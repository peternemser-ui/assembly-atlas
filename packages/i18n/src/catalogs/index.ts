import type { UiCatalogs } from '../api.js';
import { en } from './en.js';
import { zh } from './zh.js';
import { es } from './es.js';
import { hi } from './hi.js';
import { ar } from './ar.js';
import { fr } from './fr.js';
import { pt } from './pt.js';
import { ru } from './ru.js';
import { ja } from './ja.js';
import { de } from './de.js';

/**
 * All ten UI catalogs, keyed by language code. Each catalog file is typed
 * `Record<UiKey, string>`, so a missing or extra key fails the typecheck
 * before it can fail the key-set identity test.
 */
export const UI_CATALOGS: UiCatalogs = { en, zh, es, hi, ar, fr, pt, ru, ja, de };
