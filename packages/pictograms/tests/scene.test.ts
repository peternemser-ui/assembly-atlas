import { describe, expect, it } from 'vitest';
import type { Illustration, InstructionDoc } from '@atlas/core';
import { renderIllustration } from '@atlas/pictograms';
import { assertBalanced, paintValues } from './svg-structure.js';

const doc: InstructionDoc = {
  schemaVersion: 1,
  id: 'test-shelf',
  meta: { title: { en: 'Test shelf' } },
  languages: ['en'],
  defaultLanguage: 'en',
  parts: [
    { id: 'P1', name: { en: 'Side panel' }, qty: 2, icon: { kind: 'pictogram', name: 'panel' } },
    { id: 'P2', name: { en: 'Cam lock' }, qty: 4 },
  ],
  tools: [],
  warnings: [],
  steps: [],
};

const opts = { lang: 'en', fallback: 'en' } as const;

/** An exploded scene exercising every feature at once. */
const exploded: Illustration = {
  kind: 'exploded',
  actors: [
    { ref: { kind: 'part', partId: 'P1' }, transform: { x: 30, y: 40, scale: 2 }, ghost: true },
    { ref: { kind: 'part', partId: 'P2' }, transform: { x: 62, y: 44 }, count: 4 },
  ],
  arrows: [{ kind: 'curved', from: { x: 62, y: 38 }, to: { x: 40, y: 30 } }],
  zoom: { cx: 62, cy: 44, r: 8, content: [{ ref: { kind: 'pictogram', name: 'cam-lock' } }] },
};

describe('renderIllustration', () => {
  it('renders all features of an exploded scene', () => {
    const svg = renderIllustration(exploded, doc, opts);
    expect(svg.startsWith('<svg')).toBe(true);
    assertBalanced(svg);

    // Default exploded aspect is 4:3 → scene is 100 × 75.
    expect(svg).toContain('viewBox="0 0 100 75"');

    // Ghost actor: 0.35 opacity, 2,2 dash.
    expect(svg).toContain('class="aa-ghost"');
    expect(svg).toContain('opacity="0.35"');
    expect(svg).toContain('stroke-dasharray="2 2"');

    // Part without an icon falls back to the labelled generic box.
    expect(svg).toContain('aa-part-box');
    expect(svg).toContain('>P2</text>');

    // Count badge ×4.
    expect(svg).toContain('aa-count-badge');
    expect(svg).toContain('×4');

    // Curved arrow with filled head.
    expect(svg).toContain('aa-arrow-curved');
    expect(svg).toContain('aa-arrow-head');

    // Zoom inset: white disc, clipPath'd magnified content, leader line.
    expect(svg).toContain('class="aa-zoom"');
    expect(svg).toContain('aa-zoom-bg');
    expect(svg).toContain('aa-zoom-leader');
    expect(svg).toContain('id="aa-clip-1"');
    expect(svg).toContain('url(#aa-clip-1)');
    expect(svg).toContain('scale(2)');

    // Self-contained: every url() is an internal fragment reference.
    expect(svg.match(/url\((?!#)/)).toBeNull();

    // Restylable: paints limited to none / currentColor / the white backing.
    for (const v of paintValues(svg)) {
      expect(['none', 'currentColor', 'white']).toContain(v);
    }
    expect(svg).not.toMatch(/(fill|stroke)="#/);
  });

  it('is deterministic and resets generated ids on every call', () => {
    const first = renderIllustration(exploded, doc, opts);
    const second = renderIllustration(exploded, doc, opts);
    expect(second).toBe(first);
    // The id counter restarts per call: still clip-1, never clip-2.
    expect(second).toContain('aa-clip-1');
    expect(second).not.toContain('aa-clip-2');
  });

  it('mirrors the layout engine aspect defaults and honours explicit aspect', () => {
    const bare: Pick<Illustration, 'actors' | 'arrows'> = { actors: [], arrows: [] };
    expect(renderIllustration({ ...bare, kind: 'action' }, doc, opts)).toContain('viewBox="0 0 100 100"');
    expect(renderIllustration({ ...bare, kind: 'detail' }, doc, opts)).toContain('viewBox="0 0 100 100"');
    expect(renderIllustration({ ...bare, kind: 'exploded' }, doc, opts)).toContain('viewBox="0 0 100 75"');
    expect(renderIllustration({ ...bare, kind: 'placeholder' }, doc, opts)).toContain('viewBox="0 0 100 75"');
    expect(renderIllustration({ ...bare, kind: 'action', aspect: 2 }, doc, opts)).toContain('viewBox="0 0 100 50"');
  });

  it('renders a placeholder as a dashed frame with the first part pictograms centred', () => {
    const placeholder: Illustration = {
      kind: 'placeholder',
      actors: [
        { ref: { kind: 'part', partId: 'P1' } },
        { ref: { kind: 'part', partId: 'P2' } },
      ],
      arrows: [],
    };
    const svg = renderIllustration(placeholder, doc, opts);
    assertBalanced(svg);
    expect(svg).toContain('aa-placeholder');
    expect(svg).toContain('stroke-dasharray="3 3"');
    // P1 resolves to its panel pictogram; P2 to the labelled generic box.
    expect(svg).toContain('aa-part-box');
    expect(svg).toContain('>P2</text>');
    expect(renderIllustration(placeholder, doc, opts)).toBe(svg);
  });

  it('throws for an unknown pictogram name, listing the valid names', () => {
    const bad: Illustration = {
      kind: 'action',
      actors: [{ ref: { kind: 'pictogram', name: 'does-not-exist' } }],
      arrows: [],
    };
    expect(() => renderIllustration(bad, doc, opts)).toThrowError(/cam-lock/);
  });

  it('covers every arrow kind', () => {
    const arrows: Illustration = {
      kind: 'action',
      actors: [],
      arrows: [
        { kind: 'straight', from: { x: 10, y: 10 }, to: { x: 40, y: 10 } },
        { kind: 'rotate-cw', from: { x: 50, y: 50 }, to: { x: 60, y: 50 } },
        { kind: 'rotate-ccw', from: { x: 30, y: 70 }, to: { x: 38, y: 70 } },
        { kind: 'press', from: { x: 80, y: 20 }, to: { x: 80, y: 35 } },
        { kind: 'no', from: { x: 20, y: 80 }, to: { x: 40, y: 90 } },
      ],
    };
    const svg = renderIllustration(arrows, doc, opts);
    assertBalanced(svg);
    for (const kind of ['straight', 'rotate-cw', 'rotate-ccw', 'press', 'no']) {
      expect(svg).toContain(`aa-arrow-${kind}`);
    }
    expect(renderIllustration(arrows, doc, opts)).toBe(svg);
  });
});
