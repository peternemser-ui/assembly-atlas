import { useCallback, useEffect, useMemo } from 'react';
import { LANGUAGES, lstr } from '@atlas/core';
import type {
  Callout,
  InstructionDoc,
  LangCode,
  Part,
  Tool,
  Warning,
} from '@atlas/core';
import { tr } from '../state/uiText';
import { EmptyState } from './EmptyState';
import { Figure } from './Figure';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, MagnifierIcon } from './Icons';
import { Pictogram } from './Pictogram';

interface StepsProps {
  doc: InstructionDoc;
  lang: LangCode;
  stepIndex: number;
  doneSet: Set<string>;
  onStep: (index: number) => void;
  onToggleDone: (stepId: string) => void;
}

/**
 * Step-by-step mode: one plate at a time. The big light numeral is the one
 * display moment of the app; prev/next and the arrow keys follow reading
 * direction (in Arabic, "forward" is to the left); check-offs persist per
 * document and show as ticks on the filmstrip.
 */
export function Steps({ doc, lang, stepIndex, doneSet, onStep, onToggleDone }: StepsProps) {
  const dir = LANGUAGES[lang].dir;
  const fallback = doc.defaultLanguage;
  const total = doc.steps.length;
  const idx = Math.min(Math.max(stepIndex, 0), Math.max(total - 1, 0));
  const step = doc.steps[idx];

  const partById = useMemo(() => new Map<string, Part>(doc.parts.map((p) => [p.id, p])), [doc]);
  const toolById = useMemo(() => new Map<string, Tool>(doc.tools.map((t) => [t.id, t])), [doc]);
  const warningById = useMemo(
    () => new Map<string, Warning>(doc.warnings.map((w) => [w.id, w])),
    [doc],
  );

  const goPrev = useCallback(() => onStep(Math.max(0, idx - 1)), [idx, onStep]);
  const goNext = useCallback(
    () => onStep(Math.min(total - 1, idx + 1)),
    [idx, total, onStep],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const backward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === forward) {
        e.preventDefault();
        goNext();
      } else if (e.key === backward) {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dir, goNext, goPrev]);

  if (step === undefined) {
    return <EmptyState pictogram="box-open" text={tr(lang, 'noSteps')} />;
  }

  const title = lstr(step.title, lang, fallback);
  const text = lstr(step.text, lang, fallback);
  const done = doneSet.has(step.id);
  const doneCount = doc.steps.filter((s) => doneSet.has(s.id)).length;
  const BackIcon = dir === 'rtl' ? ChevronRightIcon : ChevronLeftIcon;
  const ForwardIcon = dir === 'rtl' ? ChevronLeftIcon : ChevronRightIcon;

  const renderCallout = (c: Callout, i: number) => {
    switch (c.kind) {
      case 'count': {
        const p = partById.get(c.partId);
        return (
          <span key={i} className="chip">
            <Pictogram name={p?.icon?.name ?? 'screw'} size={20} />
            <span className="text-xs font-semibold tabular-nums text-accent">×{c.qty}</span>
          </span>
        );
      }
      case 'measure':
        return (
          <span key={i} className="chip">
            <Pictogram name="tape-measure" size={20} />
            <span className="text-xs tabular-nums">{lstr(c.text, lang, fallback)}</span>
          </span>
        );
      case 'warning': {
        const w = warningById.get(c.warningId);
        if (w === undefined) return null;
        return (
          <span key={i} className="chip border-warn/40 bg-warn-wash text-warn">
            <Pictogram name={w.icon?.name ?? 'warning-triangle'} size={20} />
            <span className="text-xs">{lstr(w.text, lang, fallback)}</span>
          </span>
        );
      }
      case 'no':
        return (
          <span key={i} className="chip border-danger/40 bg-danger-wash text-danger">
            <Pictogram name="cross" size={20} />
            {c.note !== undefined && (
              <span className="text-xs">{lstr(c.note, lang, fallback)}</span>
            )}
          </span>
        );
      case 'zoom':
        return (
          <span key={i} className="chip text-ink-mute">
            <MagnifierIcon />
            {c.note !== undefined && (
              <span className="text-xs">{lstr(c.note, lang, fallback)}</span>
            )}
          </span>
        );
    }
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col px-4 py-6 sm:px-8">
      {/* numeral + title + done toggle */}
      <div className="flex items-end gap-4">
        <span aria-hidden="true" className="display-numeral text-[64px] leading-[0.9] text-accent">
          {String(step.index).padStart(2, '0')}
        </span>
        <div className="min-w-0 flex-1 pb-1">
          <p className="text-xs tabular-nums text-ink-faint">
            {tr(lang, 'stepOf', { n: step.index, total })}
          </p>
          {title !== '' && (
            <h2 className="truncate text-xl font-semibold tracking-tight">{title}</h2>
          )}
        </div>
        <button
          type="button"
          onClick={() => onToggleDone(step.id)}
          aria-pressed={done}
          className={`btn mb-1 ${done ? 'btn-primary' : 'btn-outline'}`}
        >
          <CheckIcon />
          {tr(lang, 'done')}
        </button>
      </div>

      {/* the plate */}
      <figure className="plate mt-5 overflow-hidden">
        <div className="p-6">
          <Figure
            illustration={step.illustration}
            doc={doc}
            lang={lang}
            className="mx-auto max-h-[46vh] w-full"
          />
        </div>
        {step.substeps !== undefined && step.substeps.length > 0 && (
          <div className="flex gap-5 overflow-x-auto border-t border-rule p-4">
            {step.substeps.map((ss, i) => (
              <div key={ss.id} className="flex w-44 shrink-0 flex-col gap-2">
                <span className="text-xs font-semibold text-ink-mute">
                  {String.fromCharCode(97 + i)}
                </span>
                {ss.illustration !== undefined && (
                  <Figure
                    illustration={ss.illustration}
                    doc={doc}
                    lang={lang}
                    className="w-full rounded-chip border border-rule"
                  />
                )}
                {ss.text !== undefined && (
                  <p className="text-xs leading-relaxed text-ink-mute">
                    {lstr(ss.text, lang, fallback)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </figure>

      {/* step text */}
      {text !== '' && <p className="mt-4 max-w-prose text-[15px] leading-relaxed">{text}</p>}

      {/* step warnings */}
      {step.warnings.length > 0 && (
        <div className="mt-4 space-y-2">
          {step.warnings.map((id) => {
            const w = warningById.get(id);
            if (w === undefined) return null;
            const toneClass =
              w.level === 'danger'
                ? 'border-danger/40 bg-danger-wash text-danger'
                : w.level === 'caution'
                  ? 'border-warn/40 bg-warn-wash text-warn'
                  : 'border-rule bg-plate text-ink-mute';
            return (
              <div
                key={id}
                className={`flex items-start gap-2.5 rounded-chip border px-3 py-2 text-sm ${toneClass}`}
              >
                <Pictogram name={w.icon?.name ?? 'warning-triangle'} size={20} />
                <p className="pt-px">{lstr(w.text, lang, fallback)}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* parts, tools, callouts */}
      {(step.usesParts.length > 0 || step.usesTools.length > 0 || step.callouts.length > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {step.usesParts.map((u) => {
            const p = partById.get(u.partId);
            if (p === undefined) return null;
            return (
              <span key={u.partId} className="chip">
                <Pictogram name={p.icon?.name ?? 'panel'} size={20} />
                <span className="text-xs">{lstr(p.name, lang, fallback)}</span>
                <span className="rounded-full bg-accent-wash px-1.5 py-px text-xs font-semibold tabular-nums text-accent">
                  ×{u.qty}
                </span>
              </span>
            );
          })}
          {step.usesTools.map((id) => {
            const tool = toolById.get(id);
            if (tool === undefined) return null;
            return (
              <span key={id} className="chip">
                <Pictogram name={tool.icon?.name ?? 'wrench'} size={20} />
                <span className="text-xs">{lstr(tool.name, lang, fallback)}</span>
              </span>
            );
          })}
          {step.callouts.map(renderCallout)}
        </div>
      )}

      {/* navigation + progress */}
      <div className="mt-6 flex items-center gap-4">
        <button type="button" className="btn btn-outline" onClick={goPrev} disabled={idx === 0}>
          <BackIcon />
          {tr(lang, 'previous')}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex justify-between text-xs tabular-nums text-ink-faint">
            <span>{tr(lang, 'progress')}</span>
            <span>
              {doneCount}/{total}
            </span>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-rule">
            <div
              className="h-full bg-accent transition-[width] duration-200"
              style={{ width: total > 0 ? `${(doneCount / total) * 100}%` : '0%' }}
            />
          </div>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={goNext}
          disabled={idx === total - 1}
        >
          {tr(lang, 'next')}
          <ForwardIcon />
        </button>
      </div>

      {/* filmstrip */}
      <div className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-2">
        {doc.steps.map((s, i) => {
          const isCurrent = i === idx;
          const isDone = doneSet.has(s.id);
          return (
            <button
              type="button"
              key={s.id}
              onClick={() => onStep(i)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`relative h-[72px] w-24 shrink-0 overflow-hidden rounded-chip border bg-plate transition-colors ${
                isCurrent ? 'border-accent ring-1 ring-accent' : 'border-rule hover:border-rule-strong'
              }`}
            >
              <Figure illustration={s.illustration} doc={doc} lang={lang} fill className="p-1.5" />
              <span className="absolute bottom-1 start-1.5 text-[10px] font-semibold tabular-nums text-ink-mute">
                {s.index}
              </span>
              {isDone && (
                <span className="absolute end-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-accent text-on-accent">
                  <CheckIcon className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
