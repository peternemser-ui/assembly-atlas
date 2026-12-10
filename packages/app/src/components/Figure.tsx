import { useMemo } from 'react';
import { renderIllustration } from '@atlas/pictograms';
import type { Illustration, InstructionDoc, LangCode } from '@atlas/core';

const DEFAULT_ASPECT: Record<Illustration['kind'], number> = {
  exploded: 4 / 3,
  action: 4 / 3,
  detail: 1,
  placeholder: 16 / 9,
};

interface FigureProps {
  illustration: Illustration;
  doc: InstructionDoc;
  lang: LangCode;
  className?: string;
  /** Fill the parent box instead of imposing the scene's aspect ratio. */
  fill?: boolean;
}

/**
 * A rendered scene from @atlas/pictograms (our own trusted SVG output).
 * Scenes never mirror — assembly geometry is physical — so the figure box is
 * pinned to ltr even when the shell runs right-to-left.
 */
export function Figure({ illustration, doc, lang, className, fill }: FigureProps) {
  const html = useMemo(
    () =>
      renderIllustration(illustration, doc, {
        lang,
        fallback: doc.defaultLanguage,
      }),
    [illustration, doc, lang],
  );
  const aspect = illustration.aspect ?? DEFAULT_ASPECT[illustration.kind];
  return (
    <div
      dir="ltr"
      className={`atlas-svg ${fill ? 'h-full w-full' : ''} ${className ?? ''}`}
      style={fill ? undefined : { aspectRatio: String(aspect) }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
