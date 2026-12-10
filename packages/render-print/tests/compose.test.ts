/**
 * Contract tests for composePrintHtml.
 *
 * A small document is laid out for real by the layout engine (A5, 6 steps)
 * and the resulting HTML is checked structurally: page count, direction,
 * exact mm placement of every placed block, inline SVG, zero external URLs,
 * @page geometry, and caption language resolution.
 */
import { describe, expect, it } from 'vitest';
import { validateDoc, type InstructionDoc, type Step } from '@atlas/core';
import { layoutDocument, pageSpec } from '@atlas/layout';
import { composePrintHtml } from '../src/index.js';

/** Same rounding rule the renderer uses: 0.01 mm, trailing zeros dropped. */
const mm = (n: number): string => `${Number(n.toFixed(2))}mm`;

function makeDoc(): InstructionDoc {
  const steps: Step[] = [];
  for (let i = 1; i <= 6; i++) {
    steps.push({
      id: `s${i}`,
      index: i,
      text: {
        en: `EN-CAPTION-${i} attach the side panel`,
        de: `DE-BESCHRIFTUNG-${i} Seitenwand montieren`,
        ar: `AR-الخطوة-${i}`,
      },
      usesParts: [
        { partId: 'P1', qty: 1 },
        { partId: 'P2', qty: 2 },
      ],
      usesTools: ['T1'],
      warnings: i === 1 ? ['W1'] : [],
      illustration: {
        kind: 'action',
        actors: [
          { ref: { kind: 'part', partId: 'P1' } },
          { ref: { kind: 'pictogram', name: 'screw' }, count: 2, transform: { x: 62, y: 28, scale: 0.5 } },
        ],
        arrows: [{ kind: 'straight', from: { x: 22, y: 22 }, to: { x: 60, y: 40 } }],
      },
      callouts: [
        { kind: 'count', partId: 'P2', qty: 2 },
        { kind: 'measure', text: { en: '12 mm', de: '12 mm', ar: '١٢ مم' } },
      ],
    });
  }
  return {
    schemaVersion: 1,
    id: 'test-shelf',
    meta: {
      title: { en: 'Bookcase', de: 'Bücherregal', ar: 'خزانة كتب' },
      subtitle: { en: 'Assembly instructions', de: 'Montageanleitung', ar: 'تعليمات التجميع' },
      productCode: 'ATL 100.200.30',
      difficulty: 2,
      durationMin: 25,
      people: 2,
    },
    languages: ['en', 'de', 'ar'],
    defaultLanguage: 'en',
    parts: [
      {
        id: 'P1',
        name: { en: 'Side panel', de: 'Seitenwand', ar: 'لوح جانبي' },
        qty: 6,
        icon: { kind: 'pictogram', name: 'panel' },
        dims: '600 × 200 mm',
      },
      {
        id: 'P2',
        name: { en: 'Screw', de: 'Schraube', ar: 'برغي' },
        qty: 12,
        icon: { kind: 'pictogram', name: 'screw' },
        dims: 'M6 × 40 mm',
      },
    ],
    tools: [
      {
        id: 'T1',
        name: { en: 'Allen key', de: 'Inbusschlüssel', ar: 'مفتاح ألن' },
        icon: { kind: 'pictogram', name: 'allen-key' },
      },
    ],
    warnings: [
      {
        id: 'W1',
        level: 'caution',
        text: { en: 'Two people recommended', de: 'Zwei Personen empfohlen', ar: 'يُنصح بشخصين' },
      },
    ],
    steps,
  };
}

const doc = makeDoc();
const spec = pageSpec('A5');

const layoutEn = layoutDocument(doc, 'en', spec);
const htmlEn = composePrintHtml(doc, layoutEn);
const layoutDe = layoutDocument(doc, 'de', spec);
const htmlDe = composePrintHtml(doc, layoutDe);
const layoutAr = layoutDocument(doc, 'ar', spec);
const htmlAr = composePrintHtml(doc, layoutAr);

describe('fixture document', () => {
  it('validates with no errors', () => {
    expect(validateDoc(doc).ok).toBe(true);
  });

  it('lays out with no violations', () => {
    expect(layoutEn.violations).toEqual([]);
    expect(layoutAr.violations).toEqual([]);
  });
});

describe('composePrintHtml', () => {
  it('emits exactly one .page div per laid-out page', () => {
    expect(layoutEn.pages.length).toBeGreaterThan(0);
    const count = htmlEn.split('<div class="page"').length - 1;
    expect(count).toBe(layoutEn.pages.length);
  });

  it('sets the html dir and lang attributes from the layout (ltr)', () => {
    expect(layoutEn.dir).toBe('ltr');
    expect(htmlEn).toContain('<html dir="ltr" lang="en">');
  });

  it('sets the html dir and lang attributes from the layout (rtl)', () => {
    expect(layoutAr.dir).toBe('rtl');
    expect(htmlAr).toContain('<html dir="rtl" lang="ar">');
  });

  it('places every PlacedBlock at its rect, mm rounded to 0.01', () => {
    for (const page of layoutEn.pages) {
      for (const b of page.blocks) {
        const sub =
          `left:${mm(b.rect.x)};top:${mm(b.rect.y)};` +
          `width:${mm(b.rect.w)};height:${mm(b.rect.h)}`;
        expect(htmlEn).toContain(sub);
      }
    }
  });

  it('inlines SVG pictograms', () => {
    expect(htmlEn).toContain('<svg');
  });

  it('contains no external URLs at all', () => {
    for (const html of [htmlEn, htmlDe, htmlAr]) {
      expect(html.includes('http://')).toBe(false);
      expect(html.includes('https://')).toBe(false);
    }
  });

  it('declares the @page size from the page spec', () => {
    const w = Number(layoutEn.page.widthMm.toFixed(2));
    const h = Number(layoutEn.page.heightMm.toFixed(2));
    expect(htmlEn).toContain(`@page{size:${w}mm ${h}mm;margin:0}`);
  });

  it('resolves step captions in the layout language', () => {
    expect(htmlDe).toContain('DE-BESCHRIFTUNG-1');
    // The English captions must not leak into a German edition.
    expect(htmlDe.includes('EN-CAPTION')).toBe(false);
  });

  it('honours the proof and title options', () => {
    const proofed = composePrintHtml(doc, layoutEn, { proof: true, title: 'Proof copy' });
    expect(proofed).toContain('class="proof-box"');
    expect(proofed).toContain('<title>Proof copy</title>');
    expect(htmlEn.includes('class="proof-box"')).toBe(false);
  });
});
