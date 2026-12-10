import { ALL_LANGS, LANGUAGES, isLangCode } from '@atlas/core';
import type { LangCode } from '@atlas/core';
import { tr } from '../state/uiText';
import type { Theme, View, ViewTab } from '../state/useAppState';
import { MenuIcon, MoonIcon, SunIcon } from './Icons';

const TABS: { tab: ViewTab; key: 'overview' | 'steps' | 'printPreview' }[] = [
  { tab: 'overview', key: 'overview' },
  { tab: 'steps', key: 'steps' },
  { tab: 'print', key: 'printPreview' },
];

interface TopBarProps {
  lang: LangCode;
  theme: Theme;
  view: View;
  title: string;
  onLang: (lang: LangCode) => void;
  onView: (tab: ViewTab) => void;
  onToggleTheme: () => void;
  onMenu: () => void;
}

/**
 * Document title, the three view tabs, the ten-language switcher (native
 * names), and the theme toggle. Everything is laid out with logical
 * properties so the bar mirrors cleanly under rtl.
 */
export function TopBar({ lang, theme, view, title, onLang, onView, onToggleTheme, onMenu }: TopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3 sm:gap-4 sm:px-5">
      <button
        type="button"
        className="btn-icon md:hidden"
        aria-label={tr(lang, 'menu')}
        onClick={onMenu}
      >
        <MenuIcon />
      </button>

      <h1 className="hidden min-w-0 flex-1 truncate text-sm font-semibold lg:block">{title}</h1>

      <nav className="flex h-full items-stretch gap-1 overflow-x-auto">
        {TABS.map(({ tab, key }) => {
          const active = view === tab;
          return (
            <button
              type="button"
              key={tab}
              onClick={() => onView(tab)}
              aria-current={active ? 'page' : undefined}
              className={`relative whitespace-nowrap px-3 text-sm transition-colors ${
                active ? 'font-medium text-ink' : 'text-ink-mute hover:text-ink'
              }`}
            >
              {tr(lang, key)}
              {active && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-accent" />}
            </button>
          );
        })}
      </nav>

      <div className="ms-auto flex items-center gap-2">
        <select
          className="select"
          aria-label={tr(lang, 'language')}
          value={lang}
          onChange={(e) => {
            const v = e.target.value;
            if (isLangCode(v)) onLang(v);
          }}
        >
          {ALL_LANGS.map((code) => (
            <option key={code} value={code}>
              {LANGUAGES[code].nativeName}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn-icon"
          aria-label={tr(lang, 'toggleTheme')}
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
      </div>
    </header>
  );
}
