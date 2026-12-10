import { lstr } from '@atlas/core';
import type { InstructionDoc, LangCode } from '@atlas/core';
import { tr } from '../state/uiText';
import { BrandMark } from './BrandMark';
import { PlusIcon } from './Icons';

interface RailProps {
  docs: InstructionDoc[];
  activeId: string;
  lang: LangCode;
  done: Record<string, string[]>;
  importActive: boolean;
  onSelect: (id: string) => void;
  onImport: () => void;
}

/**
 * The library rail: brand lockup, the document list with per-document
 * progress hairlines, and the one primary action — importing instructions.
 */
export function Rail({ docs, activeId, lang, done, importActive, onSelect, onImport }: RailProps) {
  return (
    <div className="flex h-full flex-col bg-paper">
      <div className="flex h-14 shrink-0 items-center border-b border-rule px-4">
        <BrandMark />
      </div>

      <p className="label px-4 pb-2 pt-5">{tr(lang, 'library')}</p>

      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {docs.length === 0 ? (
          <p className="px-3 py-6 text-sm text-ink-faint">{tr(lang, 'emptyLibrary')}</p>
        ) : (
          docs.map((d) => {
            const total = d.steps.length;
            const doneCount = (done[d.id] ?? []).length;
            const active = d.id === activeId && !importActive;
            return (
              <button
                type="button"
                key={d.id}
                onClick={() => onSelect(d.id)}
                aria-current={active ? 'true' : undefined}
                className={`w-full rounded-chip px-3 py-2.5 text-start transition-colors ${
                  active ? 'bg-accent-wash' : 'hover:bg-plate'
                }`}
              >
                <span
                  className={`block truncate text-sm font-medium ${
                    active ? 'text-accent' : 'text-ink'
                  }`}
                >
                  {lstr(d.meta.title, lang, d.defaultLanguage)}
                </span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-faint">
                  <span className="tabular-nums">{tr(lang, 'stepsCount', { n: total })}</span>
                  {doneCount > 0 && (
                    <span className="tabular-nums">
                      {doneCount}/{total}
                    </span>
                  )}
                </span>
                {doneCount > 0 && total > 0 && (
                  <span className="mt-2 block h-px w-full bg-rule">
                    <span
                      className="block h-px bg-accent"
                      style={{ width: `${(doneCount / total) * 100}%` }}
                    />
                  </span>
                )}
              </button>
            );
          })
        )}
      </nav>

      <div className="shrink-0 border-t border-rule p-4">
        <button
          type="button"
          className={`btn w-full ${importActive ? 'btn-primary' : 'btn-outline'}`}
          onClick={onImport}
        >
          <PlusIcon />
          {tr(lang, 'importDoc')}
        </button>
      </div>
    </div>
  );
}
