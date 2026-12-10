/**
 * Local document builder for layout tests. No fixture files: every test
 * constructs exactly the document shape it needs, deterministically.
 */
import type {
  Callout,
  IllustrationKind,
  InstructionDoc,
  LangCode,
  Part,
  Step,
  Tool,
  Warning,
} from '@atlas/core';

export interface MakeDocOpts {
  /** Declared languages (defaults to ['en']). Content is authored in en. */
  languages?: LangCode[];
  /** Caption text per 0-based step index; return undefined for wordless. */
  caption?: (i: number) => string | undefined;
  /** Number of 'measure' callouts per 0-based step index (default 0). */
  callouts?: (i: number) => number;
  /** Include one document-level caution warning. */
  warnings?: boolean;
  partsCount?: number;
  toolsCount?: number;
  /** Illustration kinds, cycled over steps. */
  kinds?: IllustrationKind[];
}

export function makeDoc(n: number, opts: MakeDocOpts = {}): InstructionDoc {
  const languages = opts.languages ?? ['en'];
  const partsCount = opts.partsCount ?? 4;
  const toolsCount = opts.toolsCount ?? 2;
  const kinds = opts.kinds ?? ['exploded', 'action', 'detail'];

  const parts: Part[] = Array.from({ length: partsCount }, (_, i) => ({
    id: `P${i + 1}`,
    name: { en: `Panel ${i + 1}` },
    qty: Math.max(1, n),
  }));
  const tools: Tool[] = Array.from({ length: toolsCount }, (_, i) => ({
    id: `T${i + 1}`,
    name: { en: `Tool ${i + 1}` },
  }));
  const warnings: Warning[] = opts.warnings
    ? [{ id: 'W1', level: 'caution', text: { en: 'Two people are needed for parts of this assembly.' } }]
    : [];

  const steps: Step[] = Array.from({ length: n }, (_, i) => {
    const captionText = opts.caption
      ? opts.caption(i)
      : `Attach panel ${(i % partsCount) + 1} to the frame and tighten all bolts by hand.`;
    const calloutCount = opts.callouts ? opts.callouts(i) : 0;
    const callouts: Callout[] = Array.from({ length: calloutCount }, () => ({
      kind: 'measure',
      text: { en: '40 mm' },
    }));
    const step: Step = {
      id: `S${i + 1}`,
      index: i + 1,
      usesParts: [{ partId: `P${(i % partsCount) + 1}`, qty: 1 }],
      usesTools: toolsCount > 0 ? ['T1'] : [],
      warnings: [],
      illustration: {
        kind: kinds[i % kinds.length]!,
        actors: [{ ref: { kind: 'pictogram', name: 'screw' } }],
        arrows: [],
      },
      callouts,
    };
    if (captionText !== undefined) step.text = { en: captionText };
    return step;
  });

  return {
    schemaVersion: 1,
    id: 'layout-test-doc',
    meta: { title: { en: 'Layout Test Document' }, difficulty: 2, durationMin: 45, people: 1 },
    languages,
    defaultLanguage: 'en',
    parts,
    tools,
    warnings,
    steps,
  };
}
