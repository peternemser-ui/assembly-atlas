import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importHtml } from '@atlas/ingest';

const fixture = readFileSync(new URL('../../../fixtures/desk-lamp.html', import.meta.url), 'utf8');

describe('importHtml — desk-lamp fixture', () => {
  const result = importHtml(fixture);

  it('validates with no errors', () => {
    expect(result.report.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(result.report.ok).toBe(true);
  });

  it('takes the title from the article <h1>, not the page <title> or nav', () => {
    expect(result.doc.meta.title.en).toBe('Halvora LED Desk Lamp');
    expect(result.doc.id).toBe('halvora-led-desk-lamp');
  });

  it('reads meta from the definition list', () => {
    expect(result.doc.meta.difficulty).toBe(2);
    expect(result.doc.meta.durationMin).toBe(15);
    expect(result.doc.meta.people).toBe(1);
  });

  it('reads 6 parts from the table under the parts heading', () => {
    expect(result.doc.parts).toHaveLength(6);
    expect(result.doc.parts[0]?.name.en).toBe('Weighted base');
    expect(result.doc.parts[0]?.qty).toBe(1);
    expect(result.doc.parts[0]?.dims).toBe('Ø200 mm');
    expect(result.doc.parts[4]?.name.en).toBe('Thumb nut');
    expect(result.doc.parts[4]?.qty).toBe(2);
  });

  it('reads exactly the 6 steps from the instructions <ol>, skipping nav and footer lists', () => {
    expect(result.doc.steps).toHaveLength(6);
    expect(result.doc.steps[0]?.text?.en).toContain('Unpack all parts');
    expect(result.doc.steps[5]?.text?.en).toContain('touch switch');
    // The footer "Popular manuals" links must not leak in.
    for (const step of result.doc.steps) {
      expect(step.text?.en ?? '').not.toContain('Monitor arm');
    }
  });

  it('turns the nested list into substeps of step 3', () => {
    const s3 = result.doc.steps[2];
    expect(s3?.text?.en).toBe('Route the power cord:');
    expect(s3?.substeps).toHaveLength(3);
    expect(s3?.substeps?.[0]?.text?.en).toContain('plug end');
  });

  it('gives all imported steps placeholder illustrations', () => {
    for (const step of result.doc.steps) {
      expect(step.illustration.kind).toBe('placeholder');
    }
  });

  it('records its heuristics in sourceNotes', () => {
    expect(result.sourceNotes.length).toBeGreaterThan(0);
    const joined = result.sourceNotes.join('\n');
    expect(joined).toContain('<h1>');
    expect(joined).toContain('Parts included');
    expect(joined).toContain('Assembly instructions');
    expect(joined).toContain('substep');
  });
});

describe('importHtml — pages without the expected structure', () => {
  it('imports empty sections with notes when headings are missing', () => {
    const res = importHtml('<html><body><h1>Just a title</h1><p>No lists here.</p></body></html>');
    expect(res.doc.parts).toEqual([]);
    expect(res.doc.steps).toEqual([]);
    expect(res.report.ok).toBe(false); // no steps is a validation error
    expect(res.sourceNotes.some((n) => n.includes('no parts heading'))).toBe(true);
    expect(res.sourceNotes.some((n) => n.includes('no steps heading'))).toBe(true);
  });

  it('falls back to the <title> element when there is no <h1>', () => {
    const res = importHtml(
      '<html><head><title>Fallback Name</title></head><body><h2>Steps</h2><ol><li>Only step.</li></ol></body></html>',
    );
    expect(res.doc.meta.title.en).toBe('Fallback Name');
    expect(res.doc.steps).toHaveLength(1);
  });
});
