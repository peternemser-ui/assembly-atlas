import { describe, expect, it } from 'vitest';
import { BUILTIN_PICTOGRAMS, listPictograms, renderPictogram } from '@atlas/pictograms';
import { assertBalanced, paintValues } from './svg-structure.js';

describe('builtin pictograms', () => {
  for (const name of BUILTIN_PICTOGRAMS) {
    it(`"${name}" renders a clean, self-contained svg`, () => {
      const svg = renderPictogram(name);
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      assertBalanced(svg);
      // Self-contained: no url() references and no external resources.
      expect(svg).not.toContain('url(');
      expect(svg).not.toContain('href=');
      // Restylable: paints are only ever none or currentColor, never hexes.
      for (const v of paintValues(svg)) {
        expect(['none', 'currentColor']).toContain(v);
      }
      expect(svg).not.toMatch(/(fill|stroke)="#/);
    });

    it(`"${name}" renders deterministically`, () => {
      expect(renderPictogram(name)).toBe(renderPictogram(name));
    });
  }

  it('honours size and strokeWidth options', () => {
    const svg = renderPictogram('screw', { size: 48, strokeWidth: 2.4 });
    expect(svg).toContain('width="48"');
    expect(svg).toContain('height="48"');
    expect(svg).toContain('stroke-width="2.4"');
    // The viewBox stays at the native 24-unit glyph box.
    expect(svg).toContain('viewBox="0 0 24 24"');
  });

  it('listPictograms returns every builtin name', () => {
    expect(listPictograms()).toEqual([...BUILTIN_PICTOGRAMS]);
    expect(listPictograms()).toHaveLength(31);
  });

  it('throws for unknown names and lists every valid name', () => {
    expect(() => renderPictogram('flux-capacitor')).toThrowError(/cam-lock/);
    let message = '';
    try {
      renderPictogram('flux-capacitor');
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    }
    expect(message).toContain('flux-capacitor');
    for (const name of BUILTIN_PICTOGRAMS) {
      expect(message).toContain(name);
    }
  });
});
