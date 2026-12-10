import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { lstr } from '@atlas/core';
import type {
  Callout,
  InstructionDoc,
  LangCode,
  Part,
  Step,
  Tool,
  Warning,
} from '@atlas/core';
import type { LaidOutPage, LayoutResult, PlacedBlock, RectMm } from '@atlas/layout';
import { renderIllustration } from '@atlas/pictograms';
import { Pictogram } from './Pictogram';

/**
 * One laid-out page, scaled down for the preview. The geometry comes straight
 * from the layout engine (mm rects, page origin top-left); this component
 * only converts mm to px and paints. Pages simulate print output, so their
 * colors are fixed and never theme-flip.
 */
interface PageCtx {
  doc: InstructionDoc;
  lang: LangCode;
  /** px per mm. */
  scale: number;
  partById: Map<string, Part>;
  toolById: Map<string, Tool>;
  warningById: Map<string, Warning>;
  stepById: Map<string, Step>;
}

interface PrintPageProps {
  doc: InstructionDoc;
  layout: LayoutResult;
  page: LaidOutPage;
  lang: LangCode;
  scale: number;
}

export function PrintPage({ doc, layout, page, lang, scale }: PrintPageProps) {
  const ctx = useMemo<PageCtx>(
    () => ({
      doc,
      lang,
      scale,
      partById: new Map(doc.parts.map((p) => [p.id, p])),
      toolById: new Map(doc.tools.map((t) => [t.id, t])),
      warningById: new Map(doc.warnings.map((w) => [w.id, w])),
      stepById: new Map(doc.steps.map((s) => [s.id, s])),
    }),
    [doc, lang, scale],
  );

  return (
    <div
      dir={layout.dir}
      className="relative shrink-0 overflow-hidden bg-page text-print-ink shadow-page"
      style={{
        width: layout.page.widthMm * scale,
        height: layout.page.heightMm * scale,
      }}
    >
      {page.blocks.map((block, i) => (
        <PageBlock key={i} block={block} ctx={ctx} />
      ))}
    </div>
  );
}

/** Positions are physical page coordinates; dir never moves them. */
function box(r: RectMm, scale: number): CSSProperties {
  return {
    position: 'absolute',
    left: r.x * scale,
    top: r.y * scale,
    width: r.w * scale,
    height: r.h * scale,
  };
}

function PageBlock({ block, ctx }: { block: PlacedBlock; ctx: PageCtx }) {
  const { doc, lang, scale } = ctx;
  const fallback = doc.defaultLanguage;
  const px = (mm: number) => mm * scale;

  switch (block.kind) {
    case 'cover': {
      const title = lstr(doc.meta.title, lang, fallback);
      const subtitle = lstr(doc.meta.subtitle, lang, fallback);
      const difficulty = doc.meta.difficulty;
      return (
        <div style={box(block.rect, scale)} className="flex flex-col justify-end overflow-hidden">
          <p className="font-semibold tracking-tight" style={{ fontSize: px(7), lineHeight: 1.05 }}>
            {title}
          </p>
          {subtitle !== '' && (
            <p className="mt-[0.35em] text-print-mute" style={{ fontSize: px(3.4) }}>
              {subtitle}
            </p>
          )}
          <div className="mt-[0.8em] flex items-center gap-[1.5em]" style={{ fontSize: px(3) }}>
            {doc.meta.productCode !== undefined && (
              <span className="tabular-nums">{doc.meta.productCode}</span>
            )}
            {difficulty !== undefined && (
              <span className="flex items-center" style={{ gap: px(1) }}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <span
                    key={i}
                    className={i <= difficulty ? 'bg-print-accent' : 'bg-print-rule'}
                    style={{ width: px(1.8), height: px(1.8), borderRadius: '50%' }}
                  />
                ))}
              </span>
            )}
            {doc.meta.durationMin !== undefined && (
              <span className="flex items-center gap-[0.4em] tabular-nums">
                <Pictogram name="clock" size={px(4)} />
                {doc.meta.durationMin}
              </span>
            )}
            {doc.meta.people !== undefined && doc.meta.people > 1 && (
              <span className="flex items-center gap-[0.4em]">
                <Pictogram name="two-people" size={px(4)} />
                <span className="tabular-nums">×{doc.meta.people}</span>
              </span>
            )}
          </div>
        </div>
      );
    }

    case 'warningBar': {
      const w = ctx.warningById.get(block.warningId);
      return (
        <div
          style={{ ...box(block.rect, scale), fontSize: px(3) }}
          className="flex items-center gap-[0.8em] overflow-hidden border border-print-ink px-[1em]"
        >
          <Pictogram name={w?.icon?.name ?? 'warning-triangle'} size={px(5)} />
          {w !== undefined && <p className="truncate">{lstr(w.text, lang, fallback)}</p>}
        </div>
      );
    }

    case 'partsGrid':
      return (
        <div
          style={box(block.rect, scale)}
          className="flex flex-wrap content-start gap-[0.6em] overflow-hidden border-y border-print-rule py-[0.4em]"
        >
          {block.partIds.map((id) => {
            const p = ctx.partById.get(id);
            if (p === undefined) return null;
            return (
              <span key={id} className="flex flex-col items-center" style={{ width: px(13) }}>
                <Pictogram name={p.icon?.name ?? 'panel'} size={px(8)} />
                <span className="tabular-nums" style={{ fontSize: px(2.6) }}>
                  ×{p.qty}
                </span>
              </span>
            );
          })}
        </div>
      );

    case 'toolsRow':
      return (
        <div
          style={box(block.rect, scale)}
          className="flex items-center gap-[1em] overflow-hidden"
        >
          {block.toolIds.map((id) => {
            const t = ctx.toolById.get(id);
            if (t === undefined) return null;
            return (
              <Pictogram
                key={id}
                name={t.icon?.name ?? 'wrench'}
                size={px(7)}
                className={t.optional === true ? 'opacity-50' : ''}
              />
            );
          })}
        </div>
      );

    case 'step': {
      const step = ctx.stepById.get(block.stepId);
      if (step === undefined) return null;
      return <StepBlock block={block} step={step} ctx={ctx} />;
    }

    case 'stepNumber':
      return (
        <div style={box(block.rect, scale)} className="overflow-hidden">
          <span
            className="display-numeral block text-print-accent"
            style={{ fontSize: px(block.rect.h * 0.78), lineHeight: 1 }}
          >
            {block.number}
          </span>
        </div>
      );

    case 'pageNumber':
      return (
        <div
          style={{ ...box(block.rect, scale), fontSize: px(3) }}
          className="flex items-center justify-center tabular-nums text-print-mute"
        >
          {block.number} / {block.total}
        </div>
      );
  }
}

function StepBlock({
  block,
  step,
  ctx,
}: {
  block: Extract<PlacedBlock, { kind: 'step' }>;
  step: Step;
  ctx: PageCtx;
}) {
  const { doc, lang, scale } = ctx;
  const fallback = doc.defaultLanguage;
  const px = (mm: number) => mm * scale;
  const svg = useMemo(
    () => renderIllustration(step.illustration, doc, { lang, fallback }),
    [step, doc, lang, fallback],
  );
  const title = lstr(step.title, lang, fallback);
  const text = lstr(step.text, lang, fallback);

  return (
    <>
      {/* panel frame */}
      <div style={box(block.rect, scale)} className="border border-print-rule" />
      {/* figure (scenes never mirror) */}
      <div
        dir="ltr"
        style={box(block.figure, scale)}
        className="atlas-svg overflow-hidden"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {/* caption */}
      {block.caption !== undefined && (title !== '' || text !== '') && (
        <div
          style={{ ...box(block.caption, scale), fontSize: px(2.8) }}
          className="overflow-hidden leading-snug"
        >
          {title !== '' && <span className="font-semibold">{title} </span>}
          {text}
        </div>
      )}
      {/* callouts: rects align with the step's callout list by index */}
      {block.calloutRects.map((rect, j) => {
        const callout = step.callouts[j];
        if (callout === undefined) return null;
        return (
          <div
            key={j}
            style={{ ...box(rect, scale), fontSize: px(2.6) }}
            className="flex items-center gap-[0.5em] overflow-hidden border border-print-rule px-[0.4em]"
          >
            <CalloutContent callout={callout} ctx={ctx} />
          </div>
        );
      })}
    </>
  );
}

function CalloutContent({ callout, ctx }: { callout: Callout; ctx: PageCtx }) {
  const { doc, lang, scale } = ctx;
  const fallback = doc.defaultLanguage;
  const px = (mm: number) => mm * scale;

  switch (callout.kind) {
    case 'count': {
      const p = ctx.partById.get(callout.partId);
      return (
        <>
          <Pictogram name={p?.icon?.name ?? 'screw'} size={px(4)} />
          <span className="font-semibold tabular-nums">×{callout.qty}</span>
        </>
      );
    }
    case 'measure':
      return <span className="truncate tabular-nums">{lstr(callout.text, lang, fallback)}</span>;
    case 'warning': {
      const w = ctx.warningById.get(callout.warningId);
      return (
        <>
          <Pictogram name={w?.icon?.name ?? 'warning-triangle'} size={px(4)} />
          {w !== undefined && <span className="truncate">{lstr(w.text, lang, fallback)}</span>}
        </>
      );
    }
    case 'no':
      return (
        <>
          <Pictogram name="cross" size={px(4)} />
          {callout.note !== undefined && (
            <span className="truncate">{lstr(callout.note, lang, fallback)}</span>
          )}
        </>
      );
    case 'zoom':
      return callout.note !== undefined ? (
        <span className="truncate">{lstr(callout.note, lang, fallback)}</span>
      ) : null;
  }
}
