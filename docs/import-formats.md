# Import formats

`@atlas/ingest` turns existing instructions into the validated `InstructionDoc`
IR (see `packages/core/src/types.ts`). Every importer returns an
`ImportResult`:

```ts
interface ImportResult {
  doc: InstructionDoc;        // always produced, even on failure
  report: ValidationReport;   // from validateDoc — errors make a doc unusable
  sourceNotes: string[];      // every inference, assumption, and dropped item
}
```

Importers never throw on bad input. A file that cannot be parsed at all
produces an empty document plus a report with a single error issue. A file
that parses but contains unknown constructs imports everything recognizable
and records the rest in `sourceNotes` — imports are meant to be audited, not
silently trusted.

Format detection (`detectFormat(source, filename?)`) decides in this order:
`%PDF-` magic bytes → PDF; a recognized filename extension
(`.md .markdown .txt .json .yaml .yml .html .htm .pdf`); content sniffing
(leading `{`/`[` → JSON, `<` opening a tag → HTML, a first line that is `---`
or a bare `key:` mapping → YAML); otherwise markdown. Because only the first
non-empty line is consulted for YAML, markdown documents must open with their
`# Title` heading — which the convention below requires anyway.

---

## Markdown / plain text (the authoring convention)

The markdown importer is the primary authoring path and parses a small,
precise convention — not general markdown. Lines are processed by a state
machine driven by section headings; anything unrecognized is skipped and
noted.

### Document skeleton

```markdown
# Survey Drone Sensor Boom
> difficulty: 2 | duration: 25min | people: 1

Front-mounted magnetometer boom for the SB-6 survey airframe.

## Parts
- 1x Carbon boom tube (P1) [tube] — Ø16 × 600 mm
- 4x Thumb screw (P5) [screw] — M4 × 12 mm

## Tools
- Allen key 2.5 mm (T1) [allen-key]
- optional: Soft mallet (T2) [hammer]

## Warnings
- caution: Keep the magnetometer pod away from steel tools. (W1)
- note: Tighten thumb screws by hand only. (W2)

## Steps
1. Measure and mark the clamp positions. {tools: T1} {scene: detail tube tape-measure}
   - zoom: Marks at 40 mm and 160 mm from the front end.
2. Thread the thumb screws and tighten by hand. {parts: P5 x4} {warn: W2} {scene: action screw hand-hold}
3. Check the result against the drawing.
```

### Title and meta

- `# Title` — required; the first level-1 heading becomes `meta.title` and
  (slugified) the document id unless `opts.id` is given. Extra `#` headings
  are skipped with a note.
- `> difficulty: N | duration: Nmin | people: N` — an optional blockquote line
  in the preamble. Fields are `|`-separated `key: value` pairs:
  `difficulty` 1–5, `duration` in minutes with a `min` suffix, `people` 1 or 2.
  Unknown keys and out-of-range values are skipped with a note.
- One plain preamble paragraph (before any `##` section) becomes
  `meta.subtitle`; further paragraphs are skipped with a note.

### Sections

Exactly four section names are recognized (case-insensitive):
`## Parts`, `## Tools`, `## Warnings`, `## Steps`. Any other `##` heading
starts an *unknown* section whose body is dropped (one note per section).

### Parts

```
- <qty>x <Name> (<ID>) [<pictogram>] — <dims>
```

- `<qty>x` — leading quantity prefix (`4x`); missing → quantity 1, noted.
- `(<ID>)` — stable part id (`P1`); missing → `P<n>` assigned by position, noted.
- `[<pictogram>]` — optional icon name from the builtin pictogram library.
- `— <dims>` — optional free-form dimensions after a spaced em dash
  (en dash tolerated). Keep `(…)`/`[…]` groups at the end of the line; an
  inner parenthetical like `Clamp block (upper) (P2)` survives because
  stripping stops once the id slot is filled.

### Tools

```
- <Name> (<ID>) [<pictogram>]
- optional: <Name> (<ID>) [<pictogram>]
```

The `optional:` prefix marks a tool the assembly can proceed without.

### Warnings

```
- <level>: <Text.> (<ID>) [<pictogram>]
```

`<level>` is `note`, `caution`, or `danger`; a missing level defaults to
`note` with a note recorded.

### Steps

An ordered list (`1.` or `1)`). Source numbering is renumbered sequentially
when it has gaps (noted). The step sentence may carry inline tags in braces,
which are removed from the text:

| Tag | Meaning |
| --- | --- |
| `{parts: P1 x2, P2}` | parts consumed, with optional `xN` quantities (default 1) |
| `{tools: T1, T2}` | tool ids used |
| `{warn: W1}` | warning ids attached to the step |
| `{scene: <kind> [pictogram …]}` | illustration: kind `exploded`, `action`, or `detail`, then optional builtin pictogram names added as scene actors |

A step **without** a `{scene: …}` tag gets a `placeholder` illustration (the
validator surfaces this as a quality warning). A declared scene starts from
the step's parts (with ×N count badges), followed by the listed pictograms;
positions are left to the layout defaults for the scene kind.

Indented sub-lines under a step:

- `- zoom: <text>` → a `zoom` callout on the step;
- other `- …` sub-lines are skipped with a note;
- plain indented text continues the step sentence.

The convention is English-first: imported documents declare `languages: [en]`
with `defaultLanguage: en`; translations are added by the i18n workflow.

---

## JSON and YAML (the IR itself)

`importJson` / `importYaml` accept the `InstructionDoc` structure directly
(YAML via `js-yaml`). After parsing:

1. **Structural fill** — missing collections become empty arrays; missing
   ids (`P<n>`, `T<n>`, `W<n>`, `s<n>`), step indices, and quantities are
   generated; plain strings in localizable positions are wrapped as
   `{ <defaultLanguage>: … }`; a missing `schemaVersion`/`defaultLanguage`/
   `languages` is defaulted. Every fill is recorded in `sourceNotes`.
2. **Validation** — semantic problems (broken references, bad language
   codes, inventory over-consumption, out-of-order indices) are *not*
   repaired; they are passed through so `validateDoc` reports them honestly.

A syntax error produces a failed result with one `JSON parse error:` /
`YAML parse error:` issue — never an exception.

---

## HTML (saved instruction web pages)

`importHtml` (via `parse5`) works heading-first so navigation, promos, and
footers are ignored:

- **Title** — the first `<h1>`, else the `<title>` element.
- **Meta** — the first `<dl>`: `dt/dd` pairs matched loosely
  (`difficult…` → difficulty 1–5, `time`/`duration` → minutes (unit assumed),
  `people` → 1 or 2).
- **Parts** — the first `<table>` or `<ul>` after a heading whose text
  contains "parts" (or a common translation: Teile, piezas, pièces, peças,
  детали, 部品, 零件, भाग, الأجزاء, …), stopping at the next heading. Table
  heuristics: header rows (`<th>`) are skipped; the first all-digits cell is
  the quantity, the first other non-empty cell the name, a later cell
  containing a digit the dimension note. List items use the `4x Name` prefix.
  Part ids `P1…` are assigned by row order.
- **Steps** — the first `<ol>` after a heading containing "steps",
  "assembly", or "instructions" (or a translation). Each top-level `<li>` is
  a step; a `<ul>` nested inside an `<li>` becomes that step's substeps.

Known limits (all recorded in `sourceNotes` per import):

- all steps get `placeholder` illustrations — web pages carry no scene data;
- steps are not linked to parts (not recoverable from prose);
- tools and warnings are not extracted;
- content language is assumed English;
- a page whose parts/steps live outside the heading patterns above imports
  empty sections (with notes saying which heading was missing).

---

## PDF (text-based manuals)

`importPdf` (via the `pdfjs-dist` legacy Node build) extracts positioned text
items page by page, reassembles reading-order lines by y-coordinate
(fragments within 2 units share a line; left-to-right within a line), then
segments:

- **Title** — the first text line not claimed as a step or parts heading.
- **Parts** — a line starting with "Parts" or "Hardware" followed by `:` or a
  dash opens the parts section; entries come from the same line (comma
  separated) and/or the following lines until a blank line or the first step.
  The `4x Name` quantity prefix is recognized; otherwise quantity 1, noted.
- **Steps** — lines starting `1.`, `1)`, or `Step 1`. Non-numbered lines
  inside the step region are treated as wrapped continuations of the previous
  step. Gapped numbering is renumbered sequentially, noted.

Known limits:

- scanned (image-only) PDFs contain no text items and return a failed result
  with a single clear issue — OCR is out of scope (roadmap);
- all steps get `placeholder` illustrations; original figures are not
  recovered;
- steps are not linked to parts; tools and warnings are not extracted;
- multi-column layouts may interleave lines (line reassembly is
  y-coordinate-based);
- unclaimed lines are recorded in `sourceNotes` (capped at 20, with a count
  of the remainder).

The repository fixture `fixtures/mini-manual.pdf` is a minimal classic
xref-table PDF (one page, one uncompressed content stream of `Tj` operators)
used to exercise this pipeline deterministically.
