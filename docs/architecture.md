# Architecture

## One model, many renditions

```
 sources                  model                     geometry              editions
┌───────────┐      ┌──────────────────┐      ┌──────────────────┐      ┌──────────────┐
│ markdown  │──┐   │                  │      │                  │  ┌──▶│ print HTML   │──▶ PDF
│ JSON/YAML │──┼──▶│  InstructionDoc  │─────▶│   LayoutResult   │──┤   │ (chromium)   │
│ HTML page │──┤   │  (@atlas/core)   │      │  (@atlas/layout) │  └──▶│ interactive  │
│ text PDF  │──┘   │                  │      │                  │      │ app (react)  │
└───────────┘      └──────────────────┘      └──────────────────┘      └──────────────┘
   @atlas/ingest        validation +            the hard core:           pictograms +
   + source notes       10-language             constraint-based         i18n catalogs
                        LStrings                pagination, G1–G5        shared by both
```

Three load-bearing boundaries:

1. **Importers may be heuristic; the model may not.** Everything an importer guesses is
   recorded in `sourceNotes`, and its output must pass `validateDoc` like anything else.
   Downstream code never sees a source format.
2. **The layout engine is the single authority on geometry.** Renderers receive placed
   rectangles in millimetres and draw them; neither the print composer nor the app makes
   placement decisions. This is what keeps the print and interactive editions consistent
   with each other, and what makes the layout guarantees testable in one place.
3. **Pictograms are code, not assets.** Every illustration is generated SVG from a
   declarative scene (`actors`, `arrows`, `zoom`) in the document model. This keeps
   documents diffable, keeps the repository free of binary art, and is what will make
   animation possible later: an exploded scene and its assembled state are two parameter
   sets of the same generators.

## The layout engine

`layoutDocument(doc, lang, page, options)` runs in stages:

- **measure** — text metrics without a DOM: per-script average-advance tables with a
  documented safety factor. The expansion budget from the language table
  (`LANGUAGES[lang].expansionFactor`) is applied when measuring text that falls back to
  the default language, which is how guarantee G4 (expansion-proof layout) is enforced
  at measurement time rather than discovered at render time.
- **blocks** — the document becomes abstract blocks: cover, warning bars, parts grid,
  tools row, one step block per step carrying its figure aspect, caption and callouts.
- **optimize** — dynamic programming over the step sequence chooses page breaks and
  column spans minimizing a badness score (wasted space, figure down-scaling, page
  pressure). Orphaning a step from its callouts and overflowing the content box are not
  penalized — they are unrepresentable placements; if no legal placement exists the
  engine reports an `unplaceable` violation instead of degrading silently.
- **audit** — an independent pass re-verifies G1–G3 on the final geometry, so a packer
  bug surfaces as a visible violation rather than a corrupted page.
- **hash** — `stats.deterministicHash` over the placed pages gives renderers, tests and
  the app's print preview a cheap equality check (guarantee G5).

RTL is handled in the packer: for Arabic, rows fill right-to-left and x-coordinates
mirror, while scenes inside figures do **not** flip — a drawing of a cam lock is the same
drawing in every language.

## Internationalization

Two surfaces, strictly apart:

- **UI chrome** (`@atlas/i18n`): complete, human-edited catalogs for all ten languages
  with an identical key set, used by both editions.
- **Document content**: `LString` fields inside the model, owned by the document author.
  Tooling measures completeness and generates pseudo-translations (length-expanded,
  marked, bidi-exercising) for layout stress tests.

No machine translation exists anywhere in the system. This is a product decision:
translations are reviewable files, and the system's job is to make every language
*lay out* correctly, not to write it.

## Testing strategy

- Core: validator and hash determinism.
- Ingest: fixture round-trips per format; malformed input produces reports, not throws.
- Layout: the G1–G5 guarantees as properties over a grid of page formats, column counts,
  document sizes and all ten languages.
- Pictograms: every builtin renders; output is deterministic; scenes compose.
- Render-print: structural assertions on the composed HTML (one element per page, exact
  mm geometry, correct `dir`, no external requests).
- End to end: `scripts/import-sample.ts` (every importer over every fixture) and
  `scripts/print-sample.ts` (fixture → layout → HTML → PDF via headless Chromium).
