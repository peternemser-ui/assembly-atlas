/**
 * Render a document fixture to print HTML and PDF.
 *
 * Usage:
 *   npm run print:sample -- [--doc fixtures/vinde-bookshelf.json]
 *                           [--lang en] [--format A4] [--all-langs]
 *
 * Pipeline: read JSON → validateDoc (abort on errors) → layoutDocument per
 * language → composePrintHtml → output/<id>.<lang>.html → headless Chromium
 * PDF at the exact page dimensions. Playwright is imported lazily so the
 * HTML step still works on machines without the browser installed.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLangCode, validateDoc, type InstructionDoc, type LangCode } from '@atlas/core';
import { layoutDocument, pageSpec, type PageSpec } from '@atlas/layout';
import { composePrintHtml } from '@atlas/render-print';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

type Format = 'A4' | 'Letter' | 'A5';

interface Args {
  doc: string;
  lang: LangCode;
  format: Format;
  allLangs: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    doc: 'fixtures/vinde-bookshelf.json',
    lang: 'en',
    format: 'A4',
    allLangs: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === undefined) continue;
    const next = (): string => {
      const v = argv[i + 1];
      if (v === undefined) fail(`missing value after ${a}`);
      i++;
      return v;
    };
    switch (a) {
      case '--doc':
        args.doc = next();
        break;
      case '--lang': {
        const v = next();
        if (!isLangCode(v)) fail(`unknown language "${v}"`);
        args.lang = v;
        break;
      }
      case '--format': {
        const v = next();
        if (v !== 'A4' && v !== 'Letter' && v !== 'A5') fail(`unknown format "${v}" (A4|Letter|A5)`);
        args.format = v;
        break;
      }
      case '--all-langs':
        args.allLangs = true;
        break;
      default:
        fail(`unknown argument "${a}"`);
    }
  }
  return args;
}

/** PDF via headless Chromium; null when the browser is unavailable. */
interface PdfRenderer {
  render: (html: string, outPath: string, spec: PageSpec) => Promise<void>;
  close: () => Promise<void>;
}

async function makePdfRenderer(): Promise<PdfRenderer | null> {
  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    return {
      render: async (html, outPath, spec) => {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'load' });
        await page.pdf({
          path: outPath,
          width: `${spec.widthMm}mm`,
          height: `${spec.heightMm}mm`,
          printBackground: true,
          margin: { top: '0', right: '0', bottom: '0', left: '0' },
        });
        await page.close();
      },
      close: () => browser.close(),
    };
  } catch (e) {
    const reason = e instanceof Error ? (e.message.split('\n')[0] ?? '') : String(e);
    console.error('PDF step skipped: playwright/Chromium is not available.');
    console.error('Install the browser with: npx playwright install chromium');
    console.error(`(${reason})`);
    return null;
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const docPath = isAbsolute(args.doc) ? args.doc : resolve(root, args.doc);

  let raw: string;
  try {
    raw = readFileSync(docPath, 'utf8');
  } catch {
    fail(`cannot read document "${docPath}"`);
  }
  let doc: InstructionDoc;
  try {
    doc = JSON.parse(raw) as InstructionDoc;
  } catch (e) {
    fail(`"${docPath}" is not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
  }

  const report = validateDoc(doc);
  for (const issue of report.issues) {
    console.log(`${issue.severity.padEnd(7)} ${issue.path}: ${issue.message}`);
  }
  if (!report.ok) fail(`"${doc.id}": validation failed, not rendering`);

  const langs: LangCode[] = args.allLangs ? doc.languages : [args.lang];
  if (!args.allLangs && !doc.languages.includes(args.lang)) {
    fail(`language "${args.lang}" is not declared by "${doc.id}" (has: ${doc.languages.join(', ')})`);
  }

  const spec = pageSpec(args.format);
  const outDir = join(root, 'output');
  mkdirSync(outDir, { recursive: true });

  const pdf = await makePdfRenderer();
  let failed = false;

  for (const lang of langs) {
    const layout = layoutDocument(doc, lang, spec);
    if (layout.violations.length > 0) {
      failed = true;
      for (const v of layout.violations) {
        const where = v.pageIndex !== undefined ? ` p${v.pageIndex}` : '';
        console.error(`violation ${v.kind}${where}: ${v.detail}`);
      }
    }

    const html = composePrintHtml(doc, layout);
    const base = join(outDir, `${doc.id}.${lang}`);
    writeFileSync(`${base}.html`, html, 'utf8');
    if (pdf) await pdf.render(html, `${base}.pdf`, layout.page);

    const ratios = layout.stats.fillRatios;
    const fillAvg = ratios.length > 0 ? ratios.reduce((a, b) => a + b, 0) / ratios.length : 0;
    console.log(
      `${doc.id} ${lang}  pages=${layout.stats.pageCount}` +
        ` fill=${fillAvg.toFixed(2)}` +
        ` badness=${layout.stats.badness.toFixed(1)}` +
        ` hash=${layout.stats.deterministicHash}` +
        (pdf ? '' : ' (html only)'),
    );
  }

  if (pdf) await pdf.close();
  if (failed) process.exitCode = 1;
}

await main();
