import { lstr } from '@atlas/core';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ImportPanel } from './components/ImportPanel';
import { Overview } from './components/Overview';
import { PrintPreview } from './components/PrintPreview';
import { Rail } from './components/Rail';
import { Steps } from './components/Steps';
import { TopBar } from './components/TopBar';
import { tr } from './state/uiText';
import { useAppState } from './state/useAppState';

/**
 * Shell composition: library rail (inline from md up, a slide-over below),
 * top bar, and the active view on the stage. The rail and bar are built on
 * logical properties throughout, so setting html[dir]=rtl (Arabic) mirrors
 * the entire chrome without further casing.
 */
export default function App() {
  const app = useAppState();
  const { activeDoc, lang, view, theme, railOpen } = app;
  const title = lstr(activeDoc.meta.title, lang, activeDoc.defaultLanguage);

  const rail = (
    <Rail
      docs={app.docs}
      activeId={app.activeId}
      lang={lang}
      done={app.done}
      importActive={view === 'import'}
      onSelect={app.selectDoc}
      onImport={() => {
        app.setView('import');
        app.setRailOpen(false);
      }}
    />
  );

  const stage = (() => {
    switch (view) {
      case 'overview':
        return <Overview doc={activeDoc} lang={lang} />;
      case 'steps':
        return (
          <Steps
            key={activeDoc.id}
            doc={activeDoc}
            lang={lang}
            stepIndex={app.stepIndex[activeDoc.id] ?? 0}
            doneSet={app.doneSet}
            onStep={(i) => app.setStep(activeDoc.id, i)}
            onToggleDone={(stepId) => app.toggleStepDone(activeDoc.id, stepId)}
          />
        );
      case 'print':
        return <PrintPreview key={activeDoc.id} doc={activeDoc} lang={lang} />;
      case 'import':
        return <ImportPanel lang={lang} onAdd={app.addDoc} />;
    }
  })();

  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <aside className="hidden w-72 shrink-0 border-e border-rule md:block">{rail}</aside>

      {railOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label={tr(lang, 'close')}
            className="absolute inset-0 bg-ink/30"
            onClick={() => app.setRailOpen(false)}
          />
          <aside className="absolute inset-y-0 start-0 w-72 border-e border-rule bg-paper shadow-float">
            {rail}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          lang={lang}
          theme={theme}
          view={view}
          title={title}
          onLang={app.setLang}
          onView={app.setView}
          onToggleTheme={app.toggleTheme}
          onMenu={() => app.setRailOpen(true)}
        />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <ErrorBoundary label={tr(lang, 'appError')} retryLabel={tr(lang, 'retry')}>
            {stage}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
