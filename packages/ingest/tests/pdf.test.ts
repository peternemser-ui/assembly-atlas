import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importPdf } from '@atlas/ingest';

// fixtures/mini-manual.pdf is a hand-crafted classic xref-table PDF: one page,
// one uncompressed content stream (title line, a "Parts:" line, 4 numbered
// steps). It keeps this test deterministic and fast enough to run everywhere.
const fixtureBytes = (): Uint8Array =>
  new Uint8Array(readFileSync(new URL('../../../fixtures/mini-manual.pdf', import.meta.url)));

describe('importPdf — mini-manual fixture', () => {
  it('resolves with 4 numbered steps', async () => {
    const res = await importPdf(fixtureBytes());
    expect(res.doc.steps).toHaveLength(4);
    expect(res.doc.steps.map((s) => s.index)).toEqual([1, 2, 3, 4]);
    expect(res.doc.steps[0]?.text?.en).toBe('Insert the three legs into the sockets under the seat.');
    expect(res.doc.steps[3]?.text?.en).toContain('press down on the seat');
  });

  it('reads the title from the first text line', async () => {
    const res = await importPdf(fixtureBytes());
    expect(res.doc.meta.title.en).toBe('Pocket Field Stool');
    expect(res.doc.id).toBe('pocket-field-stool');
  });

  it('harvests the inline parts line', async () => {
    const res = await importPdf(fixtureBytes());
    expect(res.doc.parts).toHaveLength(3);
    expect(res.doc.parts.map((p) => [p.name.en, p.qty])).toEqual([
      ['Leg', 3],
      ['Seat', 1],
      ['Thumb knob', 3],
    ]);
  });

  it('validates with no errors and records its heuristics', async () => {
    const res = await importPdf(fixtureBytes());
    expect(res.report.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(res.report.ok).toBe(true);
    expect(res.doc.steps.every((s) => s.illustration.kind === 'placeholder')).toBe(true);
    const joined = res.sourceNotes.join('\n');
    expect(joined).toContain('title taken from the first text line');
    expect(joined).toContain('parts section recognized');
    expect(joined).toContain('placeholder illustrations');
  });

  it('returns a clear single-issue report for undecodable bytes instead of throwing', async () => {
    // Valid magic, garbage body: pdfjs fails to parse → failed ImportResult.
    const res = await importPdf(new TextEncoder().encode('%PDF-1.4\nnot really a pdf'));
    expect(res.report.ok).toBe(false);
    expect(res.report.issues).toHaveLength(1);
    expect(res.doc.steps).toEqual([]);
  });
});
