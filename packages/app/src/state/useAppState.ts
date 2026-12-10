import { useCallback, useEffect, useMemo, useState } from 'react';
import { LANGUAGES, isLangCode } from '@atlas/core';
import type { InstructionDoc, LangCode } from '@atlas/core';
import vindeBookshelf from '@fixtures/vinde-bookshelf.json';
import { loadJson, loadString, saveJson, saveString } from './storage';

/**
 * The whole application state in one small hook: library, active document,
 * UI language, view, theme, per-document step position and check-offs.
 * No router — the view union is the navigation model.
 */
export type ViewTab = 'overview' | 'steps' | 'print';
export type View = ViewTab | 'import';
export type Theme = 'light' | 'dark';

const LIBRARY_KEY = 'atlas:library';
const LANG_KEY = 'atlas:lang';
const THEME_KEY = 'atlas:theme';
const progressKey = (docId: string) => `atlas:progress:${docId}`;

/** The flagship fixture ships with the app and is always first in the library. */
const FIXTURE: InstructionDoc = vindeBookshelf;

function loadLibrary(): InstructionDoc[] {
  const docs: InstructionDoc[] = [FIXTURE];
  const imported = loadJson<InstructionDoc[]>(LIBRARY_KEY) ?? [];
  for (const d of imported) {
    if (d && typeof d.id === 'string' && !docs.some((x) => x.id === d.id)) {
      docs.push(d);
    }
  }
  return docs;
}

function loadProgress(docIds: string[]): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const id of docIds) {
    map[id] = loadJson<string[]>(progressKey(id)) ?? [];
  }
  return map;
}

function initialLang(): LangCode {
  const stored = loadString(LANG_KEY);
  return stored !== undefined && isLangCode(stored) ? stored : 'en';
}

function initialTheme(): Theme {
  // index.html's bootstrap script already applied the class; mirror it.
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function useAppState() {
  const [docs, setDocs] = useState<InstructionDoc[]>(loadLibrary);
  const [activeId, setActiveId] = useState<string>(FIXTURE.id);
  const [lang, setLang] = useState<LangCode>(initialLang);
  const [view, setView] = useState<View>('overview');
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [railOpen, setRailOpen] = useState(false);
  const [stepIndex, setStepIndexMap] = useState<Record<string, number>>({});
  const [done, setDone] = useState<Record<string, string[]>>(() =>
    loadProgress(loadLibrary().map((d) => d.id)),
  );

  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeId) ?? FIXTURE,
    [docs, activeId],
  );

  // The document tree mirrors the UI language: Arabic flips the whole shell.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = LANGUAGES[lang].dir;
    saveString(LANG_KEY, lang);
  }, [lang]);

  // Theme class only; persistence happens on explicit toggles so a first
  // visit keeps following the OS preference.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark';
      saveString(THEME_KEY, next);
      return next;
    });
  }, []);

  const selectDoc = useCallback((id: string) => {
    setActiveId(id);
    setRailOpen(false);
    setView((v) => (v === 'import' ? 'overview' : v));
  }, []);

  /** Add an imported document, de-duplicating its id against the library. */
  const addDoc = useCallback(
    (doc: InstructionDoc): string => {
      let id = doc.id;
      let n = 2;
      while (docs.some((d) => d.id === id)) {
        id = `${doc.id}-${n}`;
        n += 1;
      }
      const next = [...docs, { ...doc, id }];
      setDocs(next);
      // Everything after the bundled fixture is user-imported and persisted.
      saveJson(LIBRARY_KEY, next.slice(1));
      setActiveId(id);
      setView('overview');
      return id;
    },
    [docs],
  );

  const setStep = useCallback((docId: string, index: number) => {
    setStepIndexMap((prev) => ({ ...prev, [docId]: index }));
  }, []);

  const toggleStepDone = useCallback(
    (docId: string, stepId: string) => {
      const cur = done[docId] ?? [];
      const next = cur.includes(stepId)
        ? cur.filter((s) => s !== stepId)
        : [...cur, stepId];
      setDone({ ...done, [docId]: next });
      saveJson(progressKey(docId), next);
    },
    [done],
  );

  const doneSet = useMemo(
    () => new Set(done[activeDoc.id] ?? []),
    [done, activeDoc],
  );

  return {
    docs,
    activeDoc,
    activeId,
    lang,
    view,
    theme,
    railOpen,
    stepIndex,
    done,
    doneSet,
    dir: LANGUAGES[lang].dir,
    setLang,
    setView,
    setRailOpen,
    toggleTheme,
    selectDoc,
    addDoc,
    setStep,
    toggleStepDone,
  };
}

export type AppState = ReturnType<typeof useAppState>;
