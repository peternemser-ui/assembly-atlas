import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { lstr } from '@atlas/core';
import type { InstructionDoc, LangCode, ValidationIssue } from '@atlas/core';
import { importFromFile, importFromText } from '../state/importers';
import type { ImportOutcome } from '../state/importers';
import { tr } from '../state/uiText';
import type { UiKey } from '../state/uiText';
import { EmptyState } from './EmptyState';
import { CheckIcon } from './Icons';
import { Pictogram } from './Pictogram';

type Phase =
  | { k: 'idle' }
  | { k: 'busy' }
  | { k: 'review'; outcome: Extract<ImportOutcome, { kind: 'ok' }> }
  | { k: 'failed'; outcome: Exclude<ImportOutcome, { kind: 'ok' }> };

const FAILURE_KEY: Record<Exclude<ImportOutcome, { kind: 'ok' }>['kind'], UiKey> = {
  'pdf-unavailable': 'pdfCliOnly',
  'unknown-format': 'unknownFormat',
  'read-failed': 'readFailed',
};

const ACCEPT = '.md,.markdown,.txt,.json,.yaml,.yml,.html,.htm,.pdf';
const EXTENSIONS = ['.md', '.json', '.yaml', '.html', '.pdf'];

interface ImportPanelProps {
  lang: LangCode;
  onAdd: (doc: InstructionDoc) => void;
}

/**
 * Bring in old instructions: drop or browse a file, or paste text. The
 * validation report (errors red, warnings amber) and the importer's source
 * notes are shown before anything enters the library; documents with errors
 * cannot be added.
 */
export function ImportPanel({ lang, onAdd }: ImportPanelProps) {
  const [phase, setPhase] = useState<Phase>({ k: 'idle' });
  const [dragOver, setDragOver] = useState(false);
  const [pasted, setPasted] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const settle = (outcome: ImportOutcome) => {
    setPhase(
      outcome.kind === 'ok' ? { k: 'review', outcome } : { k: 'failed', outcome },
    );
  };

  const receiveFile = async (file: File) => {
    setPhase({ k: 'busy' });
    settle(await importFromFile(file));
  };

  const receiveText = () => {
    if (pasted.trim() === '') return;
    setPhase({ k: 'busy' });
    settle(importFromText(pasted));
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file !== undefined) void receiveFile(file);
  };

  if (phase.k === 'busy') {
    return (
      <div className="animate-pulse">
        <EmptyState pictogram="clock" text={tr(lang, 'reading')} />
      </div>
    );
  }

  if (phase.k === 'failed') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-8">
        <h2 className="text-2xl font-semibold tracking-tight">{tr(lang, 'importDoc')}</h2>
        <div className="plate mt-6 flex flex-col items-center p-10 text-center">
          <Pictogram name="cross" size={48} className="text-danger" />
          <p className="mt-4 max-w-sm text-sm text-ink-mute">
            {tr(lang, FAILURE_KEY[phase.outcome.kind])}
          </p>
          {phase.outcome.kind === 'read-failed' && (
            <p className="mt-2 max-w-sm text-xs text-ink-faint">{phase.outcome.detail}</p>
          )}
          <button
            type="button"
            className="btn btn-outline mt-6"
            onClick={() => setPhase({ k: 'idle' })}
          >
            {tr(lang, 'cancel')}
          </button>
        </div>
      </div>
    );
  }

  if (phase.k === 'review') {
    const { doc, report, sourceNotes } = phase.outcome.result;
    const errors = report.issues.filter((i) => i.severity === 'error');
    const warnings = report.issues.filter((i) => i.severity === 'warning');
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-8">
        <h2 className="text-2xl font-semibold tracking-tight">{tr(lang, 'importDoc')}</h2>
        {phase.outcome.sourceName !== '' && (
          <p className="mt-1 text-xs text-ink-faint">{phase.outcome.sourceName}</p>
        )}

        <div className="plate mt-6 p-5">
          <p className="text-lg font-semibold">
            {lstr(doc.meta.title, lang, doc.defaultLanguage)}
          </p>
          <p className="mt-1 flex flex-wrap gap-x-4 text-xs tabular-nums text-ink-faint">
            <span>{tr(lang, 'stepsCount', { n: doc.steps.length })}</span>
            <span>{tr(lang, 'partsCount', { n: doc.parts.length })}</span>
            <span>{tr(lang, 'languagesCount', { n: doc.languages.length })}</span>
          </p>
          {report.ok ? (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-chip bg-ok-wash px-2 py-1 text-xs font-medium text-ok">
              <CheckIcon className="h-3.5 w-3.5" />
              {tr(lang, 'readyToAdd')}
            </p>
          ) : (
            <p className="mt-3 inline-flex items-center rounded-chip bg-danger-wash px-2 py-1 text-xs font-medium text-danger">
              {tr(lang, 'blockedByErrors')}
            </p>
          )}
        </div>

        {errors.length > 0 && (
          <IssueList label={tr(lang, 'errors')} issues={errors} tone="danger" />
        )}
        {warnings.length > 0 && (
          <IssueList label={tr(lang, 'warnings')} issues={warnings} tone="warn" />
        )}

        {sourceNotes.length > 0 && (
          <section className="mt-5">
            <h3 className="label">{tr(lang, 'sourceNotes')}</h3>
            <ul className="mt-2 space-y-1.5 border-s-2 border-rule ps-4">
              {sourceNotes.map((note, i) => (
                <li key={i} className="text-xs leading-relaxed text-ink-mute">
                  {note}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-8 flex gap-3">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!report.ok}
            onClick={() => onAdd(doc)}
          >
            {tr(lang, 'addToLibrary')}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setPhase({ k: 'idle' })}
          >
            {tr(lang, 'cancel')}
          </button>
        </div>
      </div>
    );
  }

  // idle
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-8">
      <h2 className="text-2xl font-semibold tracking-tight">{tr(lang, 'importDoc')}</h2>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`mt-6 flex flex-col items-center rounded-plate border border-dashed p-12 text-center transition-colors ${
          dragOver ? 'border-accent bg-accent-wash' : 'border-rule-strong'
        }`}
      >
        <Pictogram name="box-open" size={88} className="text-ink-faint" />
        <p className="mt-4 text-sm text-ink-mute">{tr(lang, 'dropOrBrowse')}</p>
        <button
          type="button"
          className="btn btn-outline mt-4"
          onClick={() => fileRef.current?.click()}
        >
          {tr(lang, 'browse')}
        </button>
        <p className="mt-4 flex gap-2 text-xs tabular-nums text-ink-faint">
          {EXTENSIONS.map((ext) => (
            <span key={ext}>{ext}</span>
          ))}
        </p>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file !== undefined) void receiveFile(file);
            e.target.value = '';
          }}
        />
      </div>

      <div className="mt-6">
        <label className="label" htmlFor="atlas-paste">
          {tr(lang, 'pasteHere')}
        </label>
        <textarea
          id="atlas-paste"
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          rows={8}
          className="mt-2 w-full resize-y rounded-plate border border-rule bg-plate p-3 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
        />
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            className="btn btn-primary"
            disabled={pasted.trim() === ''}
            onClick={receiveText}
          >
            {tr(lang, 'importText')}
          </button>
        </div>
      </div>
    </div>
  );
}

function IssueList({
  label,
  issues,
  tone,
}: {
  label: string;
  issues: ValidationIssue[];
  tone: 'danger' | 'warn';
}) {
  const toneText = tone === 'danger' ? 'text-danger' : 'text-warn';
  const toneBorder = tone === 'danger' ? 'border-danger' : 'border-warn';
  return (
    <section className="mt-5">
      <h3 className={`label ${toneText}`}>
        {label} <span className="tabular-nums">({issues.length})</span>
      </h3>
      <ul className="mt-2 divide-y divide-rule overflow-hidden rounded-plate border border-rule bg-plate">
        {issues.map((issue, i) => (
          <li key={i} className={`flex flex-col gap-0.5 border-s-2 p-3 ${toneBorder}`}>
            <span className="text-xs tabular-nums text-ink-faint">{issue.path}</span>
            <span className="text-sm">{issue.message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
