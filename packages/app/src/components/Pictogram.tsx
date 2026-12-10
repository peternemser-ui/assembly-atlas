import { useMemo } from 'react';
import { renderPictogram } from '@atlas/pictograms';

interface PictogramProps {
  name: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * One builtin pictogram from @atlas/pictograms, inlined as our own trusted
 * SVG. Strokes are currentColor, so the glyph takes the text color of its
 * surroundings in both themes.
 */
export function Pictogram({ name, size = 24, strokeWidth, className }: PictogramProps) {
  const html = useMemo(
    () => renderPictogram(name, { size, strokeWidth }),
    [name, size, strokeWidth],
  );
  return (
    <span
      aria-hidden="true"
      className={`atlas-svg inline-block shrink-0 ${className ?? ''}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
