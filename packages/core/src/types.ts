import type { LangCode, LString } from './languages.js';

/**
 * The instruction document IR.
 *
 * One validated representation from which every edition derives: the print
 * pages, the interactive app, and all ten language exports. Importers produce
 * it; nothing downstream ever reads a source format directly.
 */
export interface InstructionDoc {
  schemaVersion: 1;
  /** Stable document id, kebab-case. */
  id: string;
  meta: DocMeta;
  /** Languages this document carries content for (defaultLanguage always included). */
  languages: LangCode[];
  defaultLanguage: LangCode;
  parts: Part[];
  tools: Tool[];
  /** Document-level warnings shown before step 1. */
  warnings: Warning[];
  steps: Step[];
}

export interface DocMeta {
  title: LString;
  subtitle?: LString;
  /** Product/model code shown on the cover, e.g. "VINDE 802.611.XX". */
  productCode?: string;
  version?: string;
  author?: string;
  /** ISO date the source document was created/imported. */
  created?: string;
  /** 1 (trivial) .. 5 (expert). */
  difficulty?: 1 | 2 | 3 | 4 | 5;
  /** Estimated total assembly time in minutes. */
  durationMin?: number;
  /** How many people the assembly needs. */
  people?: 1 | 2;
}

export interface Part {
  /** Stable id within the doc, e.g. "P1". */
  id: string;
  name: LString;
  qty: number;
  /** Pictogram used in the inventory grid and step illustrations. */
  icon?: PictogramRef;
  /** Free-form dimension note, e.g. "M6 × 40 mm". */
  dims?: string;
}

export interface Tool {
  id: string;
  name: LString;
  icon?: PictogramRef;
  /** True if the step can be done without it (shown greyed). */
  optional?: boolean;
}

export type WarningLevel = 'note' | 'caution' | 'danger';

export interface Warning {
  id: string;
  level: WarningLevel;
  text: LString;
  icon?: PictogramRef;
}

export interface Step {
  id: string;
  /** 1-based position in assembly order. */
  index: number;
  /** Optional: good documents stay close to wordless. */
  title?: LString;
  text?: LString;
  usesParts: StepPartUse[];
  /** Tool ids. */
  usesTools: string[];
  /** Warning ids attached to this step. */
  warnings: string[];
  illustration: Illustration;
  callouts: Callout[];
  substeps?: Substep[];
  estMinutes?: number;
}

export interface Substep {
  id: string;
  text?: LString;
  illustration?: Illustration;
}

export interface StepPartUse {
  partId: string;
  qty: number;
}

/* ---------------------------------------------------------------- *
 * Illustrations — a declarative scene the pictogram library renders.
 * ---------------------------------------------------------------- */

export type IllustrationKind =
  /** Parts floating apart along assembly axes (the classic flat-pack view). */
  | 'exploded'
  /** An action being performed (press, turn, insert). */
  | 'action'
  /** Close-up of one detail. */
  | 'detail'
  /** No scene authored yet (imports from text-only sources). */
  | 'placeholder';

export interface Illustration {
  kind: IllustrationKind;
  /** Scene contents in draw order. */
  actors: SceneActor[];
  arrows: ArrowSpec[];
  zoom?: ZoomSpec;
  /** Aspect ratio hint (width / height) for layout; defaults per kind. */
  aspect?: number;
}

export interface SceneActor {
  /** What to draw: a named builtin pictogram or a part reference. */
  ref: PictogramRef | PartSceneRef;
  transform?: SceneTransform;
  /** Ghosted (already-assembled context) vs. solid (active in this step). */
  ghost?: boolean;
  /** Repeat count badge, e.g. ×4 next to a screw. */
  count?: number;
}

export interface PartSceneRef {
  kind: 'part';
  partId: string;
}

export interface PictogramRef {
  kind: 'pictogram';
  /** Name in the builtin pictogram library, e.g. "screw", "allen-key", "hand-press". */
  name: string;
}

export interface SceneTransform {
  /** Position in scene units (scene is 100 × 100·(1/aspect)). */
  x?: number;
  y?: number;
  scale?: number;
  /** Degrees clockwise. */
  rotate?: number;
  /** Mirror horizontally (never applied automatically by RTL; scenes do not flip). */
  flip?: boolean;
}

export type ArrowKind = 'straight' | 'curved' | 'rotate-cw' | 'rotate-ccw' | 'press' | 'no';

export interface ArrowSpec {
  kind: ArrowKind;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface ZoomSpec {
  /** Center of the zoomed region in scene units. */
  cx: number;
  cy: number;
  r: number;
  /** Scene drawn inside the zoom circle. */
  content: SceneActor[];
}

/* ---------------------------------------------------------------- *
 * Callouts — annotations the layout engine must keep with their step.
 * ---------------------------------------------------------------- */

export type Callout =
  | { kind: 'count'; partId: string; qty: number }
  | { kind: 'measure'; text: LString }
  | { kind: 'warning'; warningId: string }
  | { kind: 'no'; note?: LString }
  | { kind: 'zoom'; note?: LString };

/* ---------------------------------------------------------------- *
 * Validation report
 * ---------------------------------------------------------------- */

export interface ValidationIssue {
  severity: 'error' | 'warning';
  /** JSON-path-ish location, e.g. "steps[3].usesParts[0].partId". */
  path: string;
  message: string;
}

export interface ValidationReport {
  ok: boolean;
  issues: ValidationIssue[];
}
