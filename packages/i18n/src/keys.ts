/**
 * The UI string key set, defined exactly once. Every language catalog must
 * provide exactly these keys — no more, no fewer; the catalog test enforces
 * key-set identity across all ten languages.
 *
 * Naming: `<area>.<name>` — areas are `app`, `nav`, `doc` (document
 * furniture), `import`, `print`, `level` (warning severities) and `common`
 * (shared verbs/controls). Values may contain `{placeholder}` parameters,
 * resolved by `t`.
 */
export const UI_KEYS = [
  // Application chrome
  'app.title',
  'app.tagline',

  // Navigation
  'nav.library',
  'nav.viewer',
  'nav.import',
  'nav.printPreview',

  // Document furniture
  'doc.parts',
  'doc.tools',
  'doc.steps',
  'doc.warnings',
  'doc.step',
  'doc.page',
  'doc.stepOf', // "Step {n} of {total}"
  'doc.pageOf', // "Page {n} of {total}"
  'doc.estimatedTime',
  'doc.minutes', // "{n} min"
  'doc.difficulty',
  'doc.people',
  'doc.quantity',
  'doc.optional',
  'doc.assembled',
  'doc.progress',
  'doc.checkOff',
  'doc.reset',
  'doc.productCode',
  'doc.version',

  // Import workflow
  'import.pasteOrDrop',
  'import.formatDetected',
  'import.import',
  'import.issuesFound',
  'import.notes',
  'import.clear',

  // Print workflow
  'print.pageSize',
  'print.orientation',
  'print.portrait',
  'print.landscape',
  'print.columns',
  'print.language',
  'print.downloadPdf',
  'print.proofMarks',

  // Warning severities
  'level.note',
  'level.caution',
  'level.danger',

  // Common verbs and controls
  'common.next',
  'common.previous',
  'common.close',
  'common.open',
  'common.back',
  'common.done',
  'common.cancel',
  'common.search',
  'common.settings',
  'common.darkMode',
  'common.print',
  'common.export',
] as const;

export type UiKey = (typeof UI_KEYS)[number];
