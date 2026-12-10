/**
 * YAML importer — the IR serialized as YAML.
 *
 * YAML is the friendlier hand-authoring surface for the same structure the
 * JSON importer accepts, so after parsing it shares the JSON importer's
 * structural coercion and validation tail. Parse failures become a failed
 * ImportResult, never a thrown exception.
 */
import { load } from 'js-yaml';
import type { ImportResult } from './api.js';
import { errorMessage, failedImport, importStructured } from './json.js';

export function importYaml(source: string): ImportResult {
  let raw: unknown;
  try {
    raw = load(source);
  } catch (e) {
    return failedImport(`YAML parse error: ${errorMessage(e)}`);
  }
  return importStructured(raw);
}
