# Assembly Atlas

A studio for instruction documents in the flat-pack-manual tradition: bring in existing
instructions in whatever shape they survive in — step lists, old web pages, text PDFs,
structured data — and turn them into a precisely laid out, pictogram-first manual with a
print edition and an interactive edition, in ten languages.

The guiding idea: an instruction document is **one semantic model with many renditions**.
Importers normalize messy sources into a validated instruction model; a constraint-based
layout engine turns that model into pages; renderers give those pages physical form —
a press-ready PDF or a living web app — without either one ever inventing geometry of
its own.

## The hard problem

Automatic page layout for instruction manuals is the center of this project. The layout
engine guarantees, and its test suite enforces:

- **G1 — no overflow**: every placed block lies fully inside the page's content box.
- **G2 — no orphans**: a step panel and its callouts are never split across pages.
- **G3 — reading order**: panels flow left-to-right for LTR scripts and right-to-left for
  Arabic, top-to-bottom always.
- **G4 — expansion-proof**: a document that lays out in its default language lays out
  violation-free in *every* declared language — including a +35% German text budget and
  full RTL mirroring.
- **G5 — deterministic**: identical input produces an identical layout, verified by hash.

## Packages

| Package | What it does |
|---|---|
| `@atlas/core` | The instruction model (parts, tools, warnings, steps, scenes), validation, deterministic hashing, the ten-language table |
| `@atlas/ingest` | Importers: markdown/plain-text convention, JSON/YAML, saved HTML pages, text-based PDFs (best effort, audited via source notes) |
| `@atlas/layout` | The constraint-based pagination engine (see guarantees above) |
| `@atlas/pictograms` | Procedural SVG pictogram library — the wordless visual language: parts, tools, hands, arrows, zooms, prohibitions |
| `@atlas/i18n` | UI catalogs for all ten languages, pseudo-localization for layout stress, translation completeness tooling |
| `@atlas/render-print` | Composes laid-out pages into self-contained print HTML; headless Chromium turns it into PDF |
| `@atlas/app` | The interactive edition: library, step-by-step assembly mode with progress, import workbench, live print preview |

Languages: English, 中文, Español, हिन्दी, العربية (RTL), Français, Português, Русский,
日本語, Deutsch. Translations live in human-edited catalogs and in the document model
itself; there is no machine translation anywhere in the system, by design.

## Quick start

```bash
npm install
npm test                 # the whole suite, layout guarantees included
npm run import:sample    # run every importer over the bundled fixtures
npm run print:sample -- --doc fixtures/vinde-bookshelf.json --lang de
npm run app:dev          # the interactive edition
```

PDF output needs a Chromium once: `npx playwright install chromium`.

## Fixtures

- `fixtures/vinde-bookshelf.json` — the flagship: a ten-step flat-pack bookshelf,
  fully translated into all ten languages.
- `fixtures/sensor-boom.md` — a survey-drone sensor boom in the markdown convention.
- `fixtures/desk-lamp.html` — a saved instruction web page for the HTML importer.
- `fixtures/mini-manual.pdf` — a minimal text PDF for the PDF importer.

## Roadmap

- Animated illustrations: the scene model is declarative, so step scenes can be
  interpolated (exploded → assembled) without changing the document format.
- Scanned-PDF ingestion (image-based manuals) — out of scope for the text importers.
- Embedded font subsets for fully portable print output.
- A guided authoring mode: start from a parts list, photograph nothing, draw nothing.

## License

MIT
