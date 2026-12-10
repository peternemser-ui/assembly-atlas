/**
 * Exercise every importer against its fixture and summarize the results.
 *
 * Usage: npm run import:sample
 *
 * Per file: ok flag, step/part counts, validation warning count, and the
 * first three sourceNotes (the importer's audit trail of inferences).
 * Exits non-zero if any import fails, so this doubles as a smoke test.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  importHtml,
  importJson,
  importMarkdown,
  importPdf,
  type ImportResult,
} from '@atlas/ingest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixturesDir = join(root, 'fixtures');

const readText = (name: string): string => readFileSync(join(fixturesDir, name), 'utf8');
const readBytes = (name: string): Uint8Array => new Uint8Array(readFileSync(join(fixturesDir, name)));

let anyFail = false;

async function run(file: string, fn: () => ImportResult | Promise<ImportResult>): Promise<void> {
  try {
    const { doc, report, sourceNotes } = await fn();
    const warnCount = report.issues.filter((i) => i.severity === 'warning').length;
    console.log(
      `${file}: ok=${report.ok} steps=${doc.steps.length} parts=${doc.parts.length} warnings=${warnCount}`,
    );
    for (const note of sourceNotes.slice(0, 3)) {
      console.log(`   note: ${note}`);
    }
    if (!report.ok) {
      anyFail = true;
      const errors = report.issues.filter((i) => i.severity === 'error');
      for (const issue of errors.slice(0, 5)) {
        console.log(`   error ${issue.path}: ${issue.message}`);
      }
      if (errors.length > 5) console.log(`   … and ${errors.length - 5} more error(s)`);
    }
  } catch (e) {
    anyFail = true;
    console.log(`${file}: ok=false (importer threw: ${e instanceof Error ? e.message : String(e)})`);
  }
}

await run('sensor-boom.md', () => importMarkdown(readText('sensor-boom.md'), { id: 'sensor-boom' }));
await run('desk-lamp.html', () => importHtml(readText('desk-lamp.html'), { id: 'desk-lamp' }));
await run('mini-manual.pdf', () => importPdf(readBytes('mini-manual.pdf'), { id: 'mini-manual' }));
await run('vinde-bookshelf.json', () => importJson(readText('vinde-bookshelf.json')));

if (anyFail) process.exit(1);
