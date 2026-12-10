/**
 * @atlas/ingest — importers that turn existing instructions (markdown/plain
 * text, JSON, YAML, saved web pages, text-based PDFs) into the validated
 * InstructionDoc IR. See packages/ingest/src/api.ts for the contract and
 * docs/import-formats.md for the authoring conventions and heuristics.
 */
export { importMarkdown } from './markdown.js';
export { importJson } from './json.js';
export { importYaml } from './yaml.js';
export { importHtml } from './html.js';
export { importPdf } from './pdf.js';
export { detectFormat, type DetectedFormat } from './detect.js';
export { slugify, lstring } from './id.js';
export type {
  ImportResult,
  ImportMarkdownFn,
  ImportJsonFn,
  ImportYamlFn,
  ImportHtmlFn,
  ImportPdfFn,
} from './api.js';
