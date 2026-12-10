/**
 * Print renderer implementation.
 *
 * Turns a LayoutResult into one self-contained HTML document: inline CSS,
 * inline SVG, zero external requests. Geometry is never computed here — the
 * layout engine is the single authority; every rect arrives in page-origin
 * millimetres and is emitted verbatim (rounded to 0.01 mm) as absolute
 * positioning. The document prints 1:1 through headless Chromium with
 * `@page { margin: 0 }` and explicit page dimensions.
 *
 * Ink discipline (flat-pack print tradition): pure black on white throughout,
 * with a single accent colour (#0a5bd3) reserved for step-number chips and the
 * cover rule. Danger warnings invert to white-on-black — still monochrome.
 */
import {
  LANGUAGES,
  lstr,
  type Callout,
  type InstructionDoc,
  type LangCode,
  type LString,
  type Part,
  type Step,
  type Tool,
  type Warning,
} from '@atlas/core';
import type { LaidOutPage, PageSpec, PlacedBlock, RectMm } from '@atlas/layout';
import { renderIllustration, renderPictogram } from '@atlas/pictograms';
import { t } from '@atlas/i18n';
import type { ComposePrintHtmlFn } from './api.js';

/** The one accent colour. Used by step-number chips and the cover rule ONLY. */
const ACCENT = '#0a5bd3';

/* ------------------------------------------------------------------ *
 * Formatting helpers
 * ------------------------------------------------------------------ */

/** Round to 0.01 and drop trailing zeros ("12", "12.5", "12.35"). */
function fmt(n: number): string {
  return String(Number(n.toFixed(2)));
}

function mm(n: number): string {
  return `${fmt(n)}mm`;
}

/** Absolute placement at a page-origin rect. Physical left/top on purpose:
 * the layout engine already mirrored rects for RTL languages (G3/G4). */
function rectStyle(r: RectMm): string {
  return `position:absolute;left:${mm(r.x)};top:${mm(r.y)};width:${mm(r.w)};height:${mm(r.h)}`;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Prepare library SVG for inlining. xmlns declarations are redundant on SVG
 * embedded in an HTML document, and removing them upholds a hard output
 * guarantee of this renderer: the emitted document contains no URL-shaped
 * text at all (nothing a print house or offline viewer could try to fetch).
 */
function inlineSvg(svg: string): string {
  return svg.replace(/\s+xmlns(?::[A-Za-z]+)?="[^"]*"/g, '');
}

function picto(name: string): string {
  return inlineSvg(renderPictogram(name));
}

/** Local magnifier glyph for zoom callouts (not part of the builtin set). */
const ZOOM_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
  '<circle cx="10.5" cy="10.5" r="5.8"/>' +
  '<line x1="15" y1="15" x2="20.5" y2="20.5"/>' +
  '<line x1="8.2" y1="10.5" x2="12.8" y2="10.5"/>' +
  '<line x1="10.5" y1="8.2" x2="10.5" y2="12.8"/>' +
  '</svg>';

/* ------------------------------------------------------------------ *
 * Typography — system stacks with full script coverage, chosen by the
 * script family of the layout language. No webfonts: a print HTML must
 * render identically with the network unplugged.
 * ------------------------------------------------------------------ */

function fontStack(lang: LangCode): string {
  const latin = `'Inter','Segoe UI',system-ui,sans-serif`;
  switch (LANGUAGES[lang].script) {
    case 'cjk':
      return lang === 'ja'
        ? `'Inter','Noto Sans JP','Yu Gothic','Segoe UI',system-ui,sans-serif`
        : `'Inter','Noto Sans SC','Microsoft YaHei','Segoe UI',system-ui,sans-serif`;
    case 'devanagari':
      return `'Inter','Noto Sans Devanagari','Nirmala UI','Segoe UI',system-ui,sans-serif`;
    case 'arabic':
      // Script font first so Arabic glyphs prefer Naskh over Segoe UI's own.
      return `'Noto Naskh Arabic','Segoe UI','Inter',system-ui,sans-serif`;
    case 'latin':
    case 'cyrillic':
      return latin; // Inter and Segoe UI both carry full Cyrillic.
  }
}

/* ------------------------------------------------------------------ *
 * Render context
 * ------------------------------------------------------------------ */

interface Ctx {
  doc: InstructionDoc;
  lang: LangCode;
  /** Fallback language for untranslated strings (the doc default). */
  fb: LangCode;
  dir: 'ltr' | 'rtl';
  parts: Map<string, Part>;
  tools: Map<string, Tool>;
  warnings: Map<string, Warning>;
  steps: Map<string, Step>;
  /** Step ids that already received a dedicated stepNumber block. */
  numbered: Set<string>;
}

function assertNever(x: never): never {
  throw new Error(`unknown block ${JSON.stringify(x)}`);
}

/* ------------------------------------------------------------------ *
 * Block renderers
 * ------------------------------------------------------------------ */

function renderCover(rect: RectMm, ctx: Ctx): string {
  const m = ctx.doc.meta;
  const title = esc(lstr(m.title, ctx.lang, ctx.fb));
  const subtitle = m.subtitle
    ? `<p class="cover-subtitle">${esc(lstr(m.subtitle, ctx.lang, ctx.fb))}</p>`
    : '';
  const code = m.productCode ? `<p class="cover-code">${esc(m.productCode)}</p>` : '';

  const items: string[] = [];
  if (m.difficulty !== undefined) {
    const dots = '●'.repeat(m.difficulty) + '○'.repeat(5 - m.difficulty);
    items.push(`<span class="meta-item"><span class="dots">${dots}</span></span>`);
  }
  if (m.durationMin !== undefined) {
    items.push(
      `<span class="meta-item">${picto('clock')}<span>${esc(
        t(ctx.lang, 'doc.minutes', { n: m.durationMin }),
      )}</span></span>`,
    );
  }
  if (m.people === 2) {
    items.push(`<span class="meta-item">${picto('two-people')}</span>`);
  }
  const meta = items.length > 0 ? `<div class="cover-meta">${items.join('')}</div>` : '';

  return (
    `<section class="cover" style="${rectStyle(rect)}">` +
    `<div class="cover-rule"></div>` +
    `<h1 class="cover-title">${title}</h1>` +
    subtitle +
    code +
    meta +
    `</section>`
  );
}

function renderWarningBar(rect: RectMm, warning: Warning | undefined, ctx: Ctx): string {
  if (!warning) {
    return `<div class="warn warn--note" style="${rectStyle(rect)}"></div>`;
  }
  const icon = picto(warning.icon?.name ?? 'warning-triangle');
  const text = esc(lstr(warning.text, ctx.lang, ctx.fb));
  return (
    `<div class="warn warn--${warning.level}" style="${rectStyle(rect)}">` +
    `${icon}<span class="warn-text">${text}</span></div>`
  );
}

function renderPartsGrid(rect: RectMm, partIds: string[], ctx: Ctx): string {
  const cells = partIds
    .map((id) => {
      const p = ctx.parts.get(id);
      if (!p) return '';
      const dims = p.dims ? `<span class="part-dims">${esc(p.dims)}</span>` : '';
      return (
        `<div class="part">` +
        picto(p.icon?.name ?? 'panel') +
        `<span class="part-id">${esc(p.id)}</span>` +
        `<span class="part-qty">×${p.qty}</span>` +
        `<span class="part-name">${esc(lstr(p.name, ctx.lang, ctx.fb))}</span>` +
        dims +
        `</div>`
      );
    })
    .join('');
  return `<div class="parts" style="${rectStyle(rect)}">${cells}</div>`;
}

function renderToolsRow(rect: RectMm, toolIds: string[], ctx: Ctx): string {
  const items = toolIds
    .map((id) => {
      const tool = ctx.tools.get(id);
      if (!tool) return '';
      const cls = tool.optional === true ? 'tool tool--optional' : 'tool';
      return (
        `<div class="${cls}">` +
        picto(tool.icon?.name ?? 'wrench') +
        `<span>${esc(lstr(tool.name, ctx.lang, ctx.fb))}</span></div>`
      );
    })
    .join('');
  return `<div class="tools" style="${rectStyle(rect)}">${items}</div>`;
}

function renderChip(rect: RectMm, n: number): string {
  const size = Math.min(rect.w, rect.h) * 0.5;
  return `<div class="chip" style="${rectStyle(rect)};font-size:${mm(size)}">${n}</div>`;
}

type StepBlock = Extract<PlacedBlock, { kind: 'step' }>;

function renderStep(b: StepBlock, ctx: Ctx): string {
  const out: string[] = [`<section class="step" style="${rectStyle(b.rect)}"></section>`];
  const step = ctx.steps.get(b.stepId);
  if (!step) return out.join('');

  // The layout usually places a dedicated stepNumber block; when it does not,
  // draw a small chip inside the panel's inline-start corner so a step is
  // never left unnumbered.
  if (!ctx.numbered.has(step.id)) {
    const d = 7;
    const x = ctx.dir === 'rtl' ? b.rect.x + b.rect.w - d - 1.5 : b.rect.x + 1.5;
    out.push(renderChip({ x, y: b.rect.y + 1.5, w: d, h: d }, step.index));
  }

  const svg = inlineSvg(
    renderIllustration(step.illustration, ctx.doc, { lang: ctx.lang, fallback: ctx.fb }),
  );
  out.push(`<div class="figure" style="${rectStyle(b.figure)}">${svg}</div>`);

  if (b.caption) {
    const text = lstr(step.text ?? step.title, ctx.lang, ctx.fb);
    if (text !== '') {
      out.push(`<div class="caption" style="${rectStyle(b.caption)}">${esc(text)}</div>`);
    }
  }

  const n = Math.min(step.callouts.length, b.calloutRects.length);
  for (let i = 0; i < n; i++) {
    const callout = step.callouts[i];
    const rect = b.calloutRects[i];
    if (!callout || !rect) continue;
    out.push(`<div class="callout" style="${rectStyle(rect)}">${calloutInner(callout, ctx)}</div>`);
  }
  return out.join('');
}

function noteSpan(note: LString | undefined, ctx: Ctx): string {
  if (!note) return '';
  const text = lstr(note, ctx.lang, ctx.fb);
  return text === '' ? '' : `<span>${esc(text)}</span>`;
}

function calloutInner(c: Callout, ctx: Ctx): string {
  switch (c.kind) {
    case 'count': {
      const part = ctx.parts.get(c.partId);
      return `${picto(part?.icon?.name ?? 'panel')}<span class="co-qty">×${c.qty}</span>`;
    }
    case 'measure':
      return `${picto('tape-measure')}<span>${esc(lstr(c.text, ctx.lang, ctx.fb))}</span>`;
    case 'warning': {
      const w = ctx.warnings.get(c.warningId);
      return picto(w?.icon?.name ?? 'warning-triangle');
    }
    case 'zoom':
      return `${ZOOM_ICON}${noteSpan(c.note, ctx)}`;
    case 'no':
      return `${picto('cross')}${noteSpan(c.note, ctx)}`;
    default:
      return assertNever(c);
  }
}

function renderPageNumber(rect: RectMm, n: number, total: number, ctx: Ctx): string {
  const label = esc(t(ctx.lang, 'doc.pageOf', { n, total }));
  return `<div class="folio" style="${rectStyle(rect)}">${label}</div>`;
}

function renderBlock(b: PlacedBlock, ctx: Ctx): string {
  switch (b.kind) {
    case 'cover':
      return renderCover(b.rect, ctx);
    case 'warningBar':
      return renderWarningBar(b.rect, ctx.warnings.get(b.warningId), ctx);
    case 'partsGrid':
      return renderPartsGrid(b.rect, b.partIds, ctx);
    case 'toolsRow':
      return renderToolsRow(b.rect, b.toolIds, ctx);
    case 'step':
      return renderStep(b, ctx);
    case 'stepNumber':
      return renderChip(b.rect, b.number);
    case 'pageNumber':
      return renderPageNumber(b.rect, b.number, b.total, ctx);
    default:
      return assertNever(b);
  }
}

/* ------------------------------------------------------------------ *
 * Proof overlay — margin outline + a staggered edge tab per page, for
 * checking trim and content boxes on screen or a proof print.
 * ------------------------------------------------------------------ */

function renderProof(index: number, spec: PageSpec): string {
  const m = spec.marginMm;
  const content: RectMm = {
    x: m.left,
    y: m.top,
    w: spec.widthMm - m.left - m.right,
    h: spec.heightMm - m.top - m.bottom,
  };
  const tabTop = m.top + ((index - 1) % 10) * 8;
  return (
    `<div class="proof-box" style="${rectStyle(content)}"></div>` +
    `<div class="proof-tab" style="position:absolute;right:0;top:${mm(tabTop)}">${index}</div>`
  );
}

function renderPage(page: LaidOutPage, ctx: Ctx, spec: PageSpec, proof: boolean): string {
  const blocks = page.blocks.map((b) => renderBlock(b, ctx)).join('\n');
  const overlay = proof ? `\n${renderProof(page.index, spec)}` : '';
  return (
    `<div class="page" data-page="${page.index}" ` +
    `style="width:${mm(spec.widthMm)};height:${mm(spec.heightMm)}">\n` +
    `${blocks}${overlay}\n</div>`
  );
}

/* ------------------------------------------------------------------ *
 * Stylesheet
 * ------------------------------------------------------------------ */

function stylesheet(spec: PageSpec, stack: string): string {
  const w = fmt(spec.widthMm);
  const h = fmt(spec.heightMm);
  return [
    '*{margin:0;padding:0;box-sizing:border-box}',
    `@page{size:${w}mm ${h}mm;margin:0}`,
    `body{font-family:${stack};color:#000;background:#fff;` +
      '-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    `.page{position:relative;width:${w}mm;height:${h}mm;background:#fff;overflow:hidden;` +
      'page-break-after:always;break-after:page}',
    '.page:last-child{page-break-after:auto;break-after:auto}',
    '@media screen{body{background:#d9d9d9;padding:8mm 0}' +
      '.page{margin:0 auto 8mm;box-shadow:0 .8mm 3mm rgba(0,0,0,.28)}}',
    'svg{display:block}',
    // Cover
    '.cover{display:flex;flex-direction:column;justify-content:flex-end;padding:10mm;overflow:hidden}',
    `.cover-rule{width:38%;height:1.8mm;background:${ACCENT};margin-bottom:6mm}`,
    '.cover-title{font-size:10.5mm;line-height:1.05;font-weight:800;letter-spacing:-.01em}',
    '.cover-subtitle{font-size:4.6mm;margin-top:2.5mm}',
    '.cover-code{font-size:3.4mm;letter-spacing:.12em;margin-top:2mm}',
    '.cover-meta{display:flex;align-items:center;gap:7mm;margin-top:7mm;padding-top:3mm;' +
      'border-top:.4mm solid #000;font-size:3.6mm}',
    '.meta-item{display:flex;align-items:center;gap:1.8mm}',
    '.meta-item svg{width:5mm;height:5mm}',
    '.dots{letter-spacing:.6mm}',
    // Warning bar — level expressed through the inline-start rule weight;
    // danger inverts to white-on-black (ink only, never colour).
    '.warn{display:flex;align-items:center;gap:2.6mm;padding:1.6mm 2.6mm;' +
      'border:.35mm solid #000;border-inline-start-width:1.4mm;font-size:3.1mm;' +
      'line-height:1.3;overflow:hidden}',
    '.warn svg{width:5.5mm;height:5.5mm;flex:none}',
    '.warn--note{border-inline-start-width:.35mm}',
    '.warn--caution{border-inline-start-width:1.6mm}',
    '.warn--danger{background:#000;color:#fff;border-color:#000;font-weight:700}',
    // Parts inventory
    '.parts{display:grid;grid-template-columns:repeat(auto-fill,minmax(26mm,1fr));gap:1.6mm;' +
      'align-content:start;overflow:hidden}',
    '.part{display:flex;flex-direction:column;align-items:center;text-align:center;gap:.8mm;' +
      'border:.35mm solid #000;padding:1.6mm 1mm}',
    '.part svg{width:9mm;height:9mm}',
    '.part-id{font-variant-caps:small-caps;letter-spacing:.08em;font-size:2.6mm}',
    '.part-qty{font-size:3.4mm;font-weight:700}',
    '.part-name{font-size:2.7mm;line-height:1.25}',
    '.part-dims{font-size:2.5mm;opacity:.72}',
    // Tools row
    '.tools{display:flex;align-items:center;gap:5mm;padding:1.6mm 2.4mm;' +
      'border-block:.35mm solid #000;overflow:hidden}',
    '.tool{display:flex;align-items:center;gap:1.8mm;font-size:3mm;white-space:nowrap}',
    '.tool svg{width:6.5mm;height:6.5mm}',
    '.tool--optional{opacity:.45}',
    // Step panels
    '.step{border:.35mm solid #000;border-radius:1.2mm}',
    '.figure{overflow:hidden}',
    '.figure>svg{width:100%;height:100%;display:block}',
    '.caption{font-size:3.1mm;line-height:1.35;overflow:hidden}',
    '.callout{display:flex;align-items:center;justify-content:center;gap:1.4mm;' +
      'border:.35mm solid #000;border-radius:1mm;padding:.6mm 1.4mm;font-size:2.9mm;' +
      'overflow:hidden;white-space:nowrap}',
    '.callout svg{width:4.5mm;height:4.5mm;flex:none}',
    '.co-qty{font-weight:700}',
    `.chip{display:flex;align-items:center;justify-content:center;background:${ACCENT};` +
      'color:#fff;font-weight:700;border-radius:50%}',
    // Furniture
    '.folio{display:flex;align-items:center;justify-content:center;font-size:3mm;letter-spacing:.05em}',
    '.proof-box{outline:.3mm dashed #888;pointer-events:none}',
    '.proof-tab{background:#000;color:#fff;font-size:2.6mm;line-height:1;padding:.8mm 1.6mm}',
  ].join('\n');
}

/* ------------------------------------------------------------------ *
 * Entry point
 * ------------------------------------------------------------------ */

export const composePrintHtml: ComposePrintHtmlFn = (doc, layout, opts) => {
  if (layout.doc.id !== doc.id) {
    throw new Error(`layout belongs to document "${layout.doc.id}", not "${doc.id}"`);
  }

  const ctx: Ctx = {
    doc,
    lang: layout.lang,
    fb: doc.defaultLanguage,
    dir: layout.dir,
    parts: new Map<string, Part>(doc.parts.map((p) => [p.id, p])),
    tools: new Map<string, Tool>(doc.tools.map((tool) => [tool.id, tool])),
    warnings: new Map<string, Warning>(doc.warnings.map((w) => [w.id, w])),
    steps: new Map<string, Step>(doc.steps.map((s) => [s.id, s])),
    numbered: new Set(
      layout.pages.flatMap((p) =>
        p.blocks.flatMap((b) => (b.kind === 'stepNumber' ? [b.stepId] : [])),
      ),
    ),
  };

  const proof = opts?.proof === true;
  const pagesHtml = layout.pages.map((p) => renderPage(p, ctx, layout.page, proof)).join('\n');
  const title = esc(opts?.title ?? lstr(doc.meta.title, ctx.lang, ctx.fb));

  return [
    '<!doctype html>',
    `<html dir="${layout.dir}" lang="${layout.lang}">`,
    '<head>',
    '<meta charset="utf-8">',
    `<title>${title}</title>`,
    `<style>${stylesheet(layout.page, fontStack(layout.lang))}</style>`,
    '</head>',
    '<body>',
    pagesHtml,
    '</body>',
    '</html>',
    '',
  ].join('\n');
};
