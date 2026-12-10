import { useMemo } from 'react';
import { LANGUAGES, lstr } from '@atlas/core';
import type { InstructionDoc, LangCode, WarningLevel } from '@atlas/core';
import { completeness } from '@atlas/i18n';
import { tr } from '../state/uiText';
import { Meter } from './Meter';
import { Pictogram } from './Pictogram';

const LEVEL_COLOR: Record<WarningLevel, string> = {
  note: 'text-ink-mute',
  caution: 'text-warn',
  danger: 'text-danger',
};

interface OverviewProps {
  doc: InstructionDoc;
  lang: LangCode;
}

/**
 * The cover view: title block with the document's vital signs, the warnings
 * band, the parts inventory as a hairline grid, the tools row, and the
 * per-language translation completeness meters.
 */
export function Overview({ doc, lang }: OverviewProps) {
  const fallback = doc.defaultLanguage;
  const comp = useMemo(() => completeness(doc), [doc]);
  const title = lstr(doc.meta.title, lang, fallback);
  const subtitle = lstr(doc.meta.subtitle, lang, fallback);
  const difficulty = doc.meta.difficulty;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* cover */}
      <header>
        <h2 className="max-w-3xl text-balance text-4xl font-semibold tracking-tight">{title}</h2>
        {subtitle !== '' && <p className="mt-2 max-w-2xl text-lg text-ink-mute">{subtitle}</p>}

        <dl className="mt-8 flex flex-wrap items-stretch gap-x-10 gap-y-4 border-y border-rule py-4">
          {doc.meta.productCode !== undefined && (
            <div>
              <dt className="label">{tr(lang, 'productCode')}</dt>
              <dd className="mt-1 text-sm tabular-nums">{doc.meta.productCode}</dd>
            </div>
          )}
          {difficulty !== undefined && (
            <div>
              <dt className="label">{tr(lang, 'difficulty')}</dt>
              <dd className="mt-2.5 flex gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <span
                    key={i}
                    className={`h-2 w-2 rounded-full ${i <= difficulty ? 'bg-accent' : 'bg-rule'}`}
                  />
                ))}
              </dd>
            </div>
          )}
          {doc.meta.durationMin !== undefined && (
            <div>
              <dt className="label">{tr(lang, 'estimatedTime')}</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm tabular-nums">
                <Pictogram name="clock" size={18} className="text-ink-mute" />
                {tr(lang, 'minutes', { n: doc.meta.durationMin })}
              </dd>
            </div>
          )}
          {doc.meta.people !== undefined && doc.meta.people > 1 && (
            <div>
              <dt className="label">{tr(lang, 'people')}</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm">
                <Pictogram name="two-people" size={18} className="text-ink-mute" />
                <span className="tabular-nums">×{doc.meta.people}</span>
              </dd>
            </div>
          )}
          <div>
            <dt className="label">{tr(lang, 'steps')}</dt>
            <dd className="mt-1 text-sm tabular-nums">{doc.steps.length}</dd>
          </div>
        </dl>
      </header>

      {/* warnings band */}
      {doc.warnings.length > 0 && (
        <section className="mt-10">
          <h3 className="label">{tr(lang, 'warnings')}</h3>
          <div className="mt-3 divide-y divide-rule overflow-hidden rounded-plate border border-rule bg-plate">
            {doc.warnings.map((w) => (
              <div key={w.id} className="flex items-start gap-3 p-4 text-sm">
                <Pictogram
                  name={w.icon?.name ?? 'warning-triangle'}
                  size={22}
                  className={LEVEL_COLOR[w.level]}
                />
                <p className="pt-0.5">{lstr(w.text, lang, fallback)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* parts inventory */}
      {doc.parts.length > 0 && (
        <section className="mt-12">
          <div className="flex items-baseline justify-between">
            <h3 className="label">{tr(lang, 'parts')}</h3>
            <span className="text-xs tabular-nums text-ink-faint">{doc.parts.length}</span>
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-plate border border-rule bg-rule sm:grid-cols-3 lg:grid-cols-4">
            {doc.parts.map((p) => (
              <li key={p.id} className="relative bg-plate p-4">
                <Pictogram name={p.icon?.name ?? 'panel'} size={44} />
                <p className="mt-3 text-sm font-medium leading-snug">
                  {lstr(p.name, lang, fallback)}
                </p>
                {p.dims !== undefined && (
                  <p className="mt-0.5 text-xs tabular-nums text-ink-faint">{p.dims}</p>
                )}
                <span className="absolute end-3 top-3 text-sm font-semibold tabular-nums">
                  ×{p.qty}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* tools row */}
      {doc.tools.length > 0 && (
        <section className="mt-12">
          <h3 className="label">{tr(lang, 'tools')}</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {doc.tools.map((tool) => (
              <li key={tool.id} className={`chip ${tool.optional === true ? 'opacity-60' : ''}`}>
                <Pictogram name={tool.icon?.name ?? 'wrench'} size={22} />
                <span className="text-sm">{lstr(tool.name, lang, fallback)}</span>
                {tool.optional === true && (
                  <span className="text-xs text-ink-faint">{tr(lang, 'optional')}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* translation completeness */}
      <section className="mt-12 border-t border-rule pb-6 pt-8">
        <h3 className="label">{tr(lang, 'translations')}</h3>
        <ul className="mt-4 grid gap-x-12 gap-y-3 sm:grid-cols-2">
          {doc.languages.map((code) => {
            const value = comp[code];
            const current = code === lang;
            return (
              <li key={code} className="flex items-center gap-3">
                <span
                  className={`w-24 shrink-0 truncate text-sm ${
                    current ? 'font-semibold text-ink' : 'text-ink-mute'
                  }`}
                >
                  {LANGUAGES[code].nativeName}
                </span>
                <Meter value={value} emphasized={current} />
                <span className="w-10 shrink-0 text-end text-xs tabular-nums text-ink-faint">
                  {Math.round(value * 100)}%
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
