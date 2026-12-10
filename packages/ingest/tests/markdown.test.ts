import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importMarkdown } from '@atlas/ingest';

const fixture = readFileSync(new URL('../../../fixtures/sensor-boom.md', import.meta.url), 'utf8');

describe('importMarkdown — sensor-boom fixture round-trip', () => {
  const result = importMarkdown(fixture);

  it('validates cleanly', () => {
    expect(result.report.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(result.report.ok).toBe(true);
  });

  it('reads title, subtitle, and the meta line', () => {
    expect(result.doc.meta.title.en).toBe('Survey Drone Sensor Boom');
    expect(result.doc.meta.subtitle?.en).toContain('magnetometer boom');
    expect(result.doc.meta.difficulty).toBe(2);
    expect(result.doc.meta.durationMin).toBe(25);
    expect(result.doc.meta.people).toBe(1);
    expect(result.doc.id).toBe('survey-drone-sensor-boom');
  });

  it('imports 8 steps in order', () => {
    expect(result.doc.steps).toHaveLength(8);
    result.doc.steps.forEach((s, i) => expect(s.index).toBe(i + 1));
  });

  it('accounts for every part exactly (consumption === inventory)', () => {
    expect(result.doc.parts).toHaveLength(8);
    for (const part of result.doc.parts) {
      const used = result.doc.steps
        .flatMap((s) => s.usesParts)
        .filter((u) => u.partId === part.id)
        .reduce((n, u) => n + u.qty, 0);
      expect(used, `part ${part.id}`).toBe(part.qty);
    }
  });

  it('parses part lines: qty, name, id, icon, dims', () => {
    const tube = result.doc.parts.find((p) => p.id === 'P1');
    expect(tube?.name.en).toBe('Carbon boom tube');
    expect(tube?.qty).toBe(1);
    expect(tube?.icon).toEqual({ kind: 'pictogram', name: 'tube' });
    expect(tube?.dims).toBe('Ø16 × 600 mm');
    const screws = result.doc.parts.find((p) => p.id === 'P5');
    expect(screws?.qty).toBe(4);
    expect(screws?.dims).toBe('M4 × 12 mm');
  });

  it('parses tools and warnings with levels', () => {
    expect(result.doc.tools.map((t) => t.id)).toEqual(['T1', 'T2']);
    expect(result.doc.warnings).toHaveLength(2);
    expect(result.doc.warnings[0]?.level).toBe('caution');
    expect(result.doc.warnings[1]?.level).toBe('note');
  });

  it('builds scenes from the {scene:} tag', () => {
    expect(result.doc.steps[0]?.illustration.kind).toBe('detail');
    expect(result.doc.steps[2]?.illustration.kind).toBe('exploded');
    // step 2: parts become actors (with count badges), then listed pictograms
    const s2 = result.doc.steps[1];
    expect(s2?.illustration.kind).toBe('action');
    expect(s2?.illustration.actors).toEqual([
      { ref: { kind: 'part', partId: 'P3' }, count: 2 },
      { ref: { kind: 'part', partId: 'P6' }, count: 4 },
      { ref: { kind: 'pictogram', name: 'clamp' } },
      { ref: { kind: 'pictogram', name: 'dowel' } },
      { ref: { kind: 'pictogram', name: 'hand-press' } },
    ]);
  });

  it('turns indented "- zoom:" sub-lines into zoom callouts', () => {
    const zooms = result.doc.steps[0]?.callouts.filter((c) => c.kind === 'zoom') ?? [];
    expect(zooms).toHaveLength(1);
    const zoom = zooms[0];
    const note = zoom !== undefined && zoom.kind === 'zoom' ? zoom.note?.en : undefined;
    expect(note).toContain('40 mm');
  });

  it('attaches tools and warnings to steps via tags', () => {
    expect(result.doc.steps[0]?.usesTools).toEqual(['T2']);
    expect(result.doc.steps[5]?.warnings).toEqual(['W2']);
    expect(result.doc.steps[6]?.usesTools).toEqual(['T1']);
    expect(result.doc.steps[6]?.warnings).toEqual(['W1']);
  });

  it('strips tags from the step text', () => {
    for (const step of result.doc.steps) {
      expect(step.text?.en ?? '').not.toContain('{');
      expect(step.text?.en ?? '').not.toContain('}');
    }
  });
});

describe('importMarkdown — resilience', () => {
  it('gives steps without a scene tag a placeholder illustration', () => {
    const res = importMarkdown('# T\n\n## Steps\n1. Do something.\n');
    expect(res.doc.steps[0]?.illustration.kind).toBe('placeholder');
    expect(res.sourceNotes.some((n) => n.includes('no {scene: ...} tag'))).toBe(true);
  });

  it('skips unknown constructs and records them, never fatally', () => {
    const src = [
      '# Gadget',
      '> difficulty: 9 | shoes: 2',
      '',
      '## Trivia',
      '- the original used brass fittings',
      '',
      '## Parts',
      '- 2x Bracket (P1)',
      'stray prose line',
      '',
      '## Steps',
      '1. Fit the brackets. {parts: P1 x2} {mystery: tag} {scene: action bracket}',
      '   - note: not a zoom line',
      '',
    ].join('\n');
    const res = importMarkdown(src);
    expect(res.doc.steps).toHaveLength(1);
    expect(res.doc.parts).toHaveLength(1);
    expect(res.report.ok).toBe(true);
    const joined = res.sourceNotes.join('\n');
    expect(joined).toContain('unknown section');
    expect(joined).toContain('difficulty');
    expect(joined).toContain('shoes');
    expect(joined).toContain('mystery');
    expect(joined).toContain('non-list line in Parts');
    expect(joined).toContain('unknown sub-line');
  });

  it('reports a missing title through the validator instead of throwing', () => {
    const res = importMarkdown('## Steps\n1. Only step.\n');
    expect(res.report.ok).toBe(false);
    expect(res.report.issues.some((i) => i.path === 'meta.title')).toBe(true);
    expect(res.sourceNotes.some((n) => n.includes('no "# Title"'))).toBe(true);
  });

  it('respects an explicit id and renumbers gapped step numbers', () => {
    const res = importMarkdown('# X\n\n## Steps\n1. First. {scene: detail check}\n5. Second. {scene: detail check}\n', {
      id: 'custom-id',
    });
    expect(res.doc.id).toBe('custom-id');
    expect(res.doc.steps.map((s) => s.index)).toEqual([1, 2]);
    expect(res.sourceNotes.some((n) => n.includes('renumbered'))).toBe(true);
  });
});
