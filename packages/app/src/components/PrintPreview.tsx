import { useMemo, useState } from 'react';
import { LANGUAGES, isLangCode, lstr } from '@atlas/core';
import type { InstructionDoc, LangCode } from '@atlas/core';
import { layoutDocument, pageSpec } from '@atlas/layout';
import { composePrintHtml } from '@atlas/render-print';
import { tr } from '../state/uiText';
import { CheckIcon, DownloadIcon } from './Icons';
import { PrintPage } from './PrintPage';

const FORMATS = ['A4', 'A5', 'Letter'] as const;
type Format = (typeof FORMATS)[number];

/** Preview pages render at a fixed scale so formats keep their true relative sizes. */
const PX_PER_MM = 2.2;

interface PrintPreviewProps {
  doc: InstructionDoc;
  lang: LangCode;
}

/**
 * The print edition, previewed live: language, format and column selectors
 * feed the layout engine; its mm geometry is re-painted here at preview scale
 * (composePrintHtml is only serialized for the download, never iframed).
 * Conformance is first-class: violations must be empty, and the deterministic
 * hash is shown so two runs can be compared at a glance.
 */
export function PrintPreview({ doc, lang }: PrintPreviewProps) {
  const [previewLang, setPreviewLang] = useState<LangCode>(
    doc.languages.includes(lang) ? lang : doc.defaultLanguage,
  );
  const [format, setFormat] = useState<Format>('A4');
  const [columns, setColumns] = useState(2);
  const [downloadFailed, setDownloadFailed] = useState(false);

  // A stale selection (e.g. after switching documents) falls back safely.
  const effLang = doc.languages.includes(previewLang) ? previewLang : doc.defaultLanguage;

  const layout = useMemo(
    () => layoutDocument(doc, effLang, pageSpec(format), { columns }),
    [doc, effLang, format, columns],
  );

  const download = () => {
    setDownloadFailed(false);
    try {
      const html = composePrintHtml(doc, layout, {
        title: lstr(doc.meta.title, effLang, doc.defaultLanguage),
      });
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.id}-${effLang}-${format.toLowerCase()}.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setDownloadFailed(true);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* controls */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3 border-b border-rule bg-paper px-4 py-3 sm:px-6">
        <label className="flex items-center gap-2">
          <span className="label">{tr(lang, 'language')}</span>
          <select
            className="select"
            value={effLang}
            onChange={(e) => {
              const v = e.target.value;
              if (isLangCode(v)) setPreviewLang(v);
            }}
          >
            {doc.languages.map((code) => (
              <option key={code} value={code}>
                {LANGUAGES[code].nativeName}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2">
          <span className="label">{tr(lang, 'format')}</span>
          <select
            className="select"
            value={format}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'A4' || v === 'A5' || v === 'Letter') setFormat(v);
            }}
          >
            {FORMATS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2">
          <span className="label">{tr(lang, 'columns')}</span>
          <select
            className="select tabular-nums"
            value={columns}
            onChange={(e) => setColumns(Number(e.target.value))}
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <button type="button" className="btn btn-primary ms-auto" onClick={download}>
          <DownloadIcon />
          {tr(lang, 'downloadPrintHtml')}
        </button>
      </div>

      {/* conformance + stats */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-b border-rule px-4 py-2 sm:px-6">
        {layout.violations.length === 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-chip bg-ok-wash px-2 py-1 text-xs font-medium text-ok">
            <CheckIcon className="h-3.5 w-3.5" />
            {tr(lang, 'conforming')}
          </span>
        ) : (
          <span className="text-xs font-medium text-danger">
            {tr(lang, 'violations')}{' '}
            <span className="tabular-nums">({layout.violations.length})</span>
          </span>
        )}
        <span className="flex items-center gap-4 text-xs tabular-nums text-ink-faint">
          <span>
            {tr(lang, 'pages')} {layout.stats.pageCount}
          </span>
          <span>
            {tr(lang, 'badness')} {layout.stats.badness.toFixed(1)}
          </span>
          <span>
            {tr(lang, 'hash')} {layout.stats.deterministicHash}
          </span>
        </span>
        {downloadFailed && (
          <span className="text-xs text-danger">{tr(lang, 'downloadFailed')}</span>
        )}
      </div>
      {layout.violations.length > 0 && (
        <ul className="shrink-0 space-y-1 border-b border-rule px-4 py-2 sm:px-6">
          {layout.violations.map((v, i) => (
            <li key={i} className="text-xs text-danger">
              <span className="font-medium">{v.kind}</span>
              {v.pageIndex !== undefined && (
                <span className="tabular-nums"> p.{v.pageIndex}</span>
              )}
              <span className="text-danger/80">: {v.detail}</span>
            </li>
          ))}
        </ul>
      )}

      {/* pasteboard */}
      <div className="zebra min-h-0 flex-1 overflow-auto p-6 sm:p-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-center gap-10">
          {layout.pages.map((page, i) => (
            <div key={page.index} className="flex flex-col items-center gap-2">
              <PrintPage
                doc={doc}
                layout={layout}
                page={page}
                lang={effLang}
                scale={PX_PER_MM}
              />
              <p className="flex gap-3 text-xs tabular-nums text-ink-mute">
                <span className="font-medium">{page.index}</span>
                <span>
                  {tr(lang, 'fill')} {Math.round((layout.stats.fillRatios[i] ?? 0) * 100)}%
                </span>
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
