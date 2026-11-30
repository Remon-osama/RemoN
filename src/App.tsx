import { AlertTriangle, PanelLeftOpen } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { AiFlashcardGeneratorModal } from './components/AiFlashcardGeneratorModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { FlashcardStudio } from './components/FlashcardStudio';
import { FolderDashboard } from './components/FolderDashboard';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { HighYieldNotesView } from './components/HighYieldNotesView';
import { KnowledgeGraphView } from './components/KnowledgeGraphView';
import { NoteEditorCanvas } from './components/NoteEditorCanvas';
import { NoteTabsBar } from './components/NoteTabsBar';
import { QuickCaptureModal } from './components/QuickCaptureModal';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { useAppStore } from './store/useAppStore';
import { eventMatchesCombo } from './utils/shortcuts';
import { bilingualSpellchecker } from './utils/spellchecker';

export default function App() {
  const {
    isHydrated,
    hydrate,
    notes,
    activeNoteId,
    splitScreenNoteId,
    splitRatio,
    setSplitRatio,
    activeView,
    setActiveView,
    settings,
    distractionFree,
    setDistractionFree,
    setCommandPaletteOpen,
    setQuickCaptureOpen,
    reopenLastClosedTab,
    startLectureNote,
    updateSettings,
    toggleRibbon,
    createAutoBackupNow,
    recoveryCheckpoint,
    recoverFromCheckpoint,
    dismissRecoveryCheckpoint,
    openAiAssistant,
    openFlashcardGenerator,
    requestLiveAiContextCapture,
  } = useAppStore();

  const splitContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void hydrate();
    void bilingualSpellchecker.init();
  }, [hydrate]);

  // Apply Light / Dark / System Theme & Accent Color
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark =
        settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.lang = settings.language || 'en';
      document.documentElement.style.setProperty('--rn-accent', settings.accentColor || '#2563EB');
    };

    applyTheme();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => {
      if (settings.theme === 'system') applyTheme();
    };
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, [settings.theme, settings.accentColor, settings.language]);

  // Global Customizable Command Shortcut Dispatcher
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const cmdList = settings.commandShortcuts || [];
      for (const cmd of cmdList) {
        if (eventMatchesCombo(e, cmd.keyCombo)) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation?.();
          if (cmd.id === 'commandPalette') {
            setCommandPaletteOpen(true);
          } else if (cmd.id === 'quickCapture') {
            setQuickCaptureOpen(true);
          } else if (cmd.id === 'focusMode') {
            setDistractionFree(!distractionFree);
          } else if (cmd.id === 'lectureMode') {
            startLectureNote();
          } else if (cmd.id === 'knowledgeGraph') {
            setActiveView({ type: 'graph' });
          } else if (cmd.id === 'reopenClosedTab') {
            reopenLastClosedTab();
          } else if (cmd.id === 'toggleRibbon') {
            toggleRibbon();
          } else if (cmd.id === 'openAiAssistant') {
            const hasOpenNote = Boolean(
              activeNoteId && notes.some((n) => n.id === activeNoteId && !n.isTrashed)
            );
            if (hasOpenNote) requestLiveAiContextCapture('ai');
            else openAiAssistant({ context: null });
          } else if (cmd.id === 'generateFlashcard') {
            const hasOpenNote = Boolean(
              activeNoteId && notes.some((n) => n.id === activeNoteId && !n.isTrashed)
            );
            if (hasOpenNote) requestLiveAiContextCapture('flashcard');
            else openFlashcardGenerator({ mode: 'empty-guide', context: null });
          }
          return;
        }
      }

      // Fallback Cmd/Ctrl+K always opens Command Palette
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        setCommandPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [
    settings.commandShortcuts,
    distractionFree,
    activeNoteId,
    notes,
    setCommandPaletteOpen,
    setQuickCaptureOpen,
    setDistractionFree,
    startLectureNote,
    setActiveView,
    reopenLastClosedTab,
    toggleRibbon,
    requestLiveAiContextCapture,
    openAiAssistant,
    openFlashcardGenerator,
  ]);

  // Periodic Automatic IndexedDB Backup Timer
  useEffect(() => {
    if (!isHydrated) return;
    const intervalMins = Math.max(2, settings.autoBackupIntervalMinutes || 5);
    const timer = window.setInterval(() => {
      void createAutoBackupNow();
    }, intervalMins * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [isHydrated, settings.autoBackupIntervalMinutes, createAutoBackupNow]);

  const activeNote = activeNoteId ? notes.find((n) => n.id === activeNoteId && !n.isTrashed) : null;
  const splitNote =
    splitScreenNoteId && splitScreenNoteId !== activeNoteId
      ? notes.find((n) => n.id === splitScreenNoteId && !n.isTrashed)
      : null;

  const startSplitResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    const onMove = (ev: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = (ev.clientX - rect.left) / rect.width;
      setSplitRatio(ratio);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (!isHydrated) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-neutral-50 dark:bg-[#14161A] text-neutral-500 text-sm">
        Loading RemoNOTE workspace...
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[#F6F7F9] dark:bg-[#14161A] text-neutral-900 dark:text-[#ECEEF2]">
      {!distractionFree && <Sidebar />}

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
        {!distractionFree && <NoteTabsBar />}

        {recoveryCheckpoint && (
          <div className="no-print px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Unsaved edits recovered for <strong>{recoveryCheckpoint.title}</strong> from{' '}
                {new Date(recoveryCheckpoint.savedAt).toLocaleTimeString()}.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={recoverFromCheckpoint}
                className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700"
              >
                Recover Note
              </button>
              <button
                type="button"
                onClick={dismissRecoveryCheckpoint}
                className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {settings.sidebarCollapsed && !activeNote && !distractionFree && (
          <button
            type="button"
            onClick={() => updateSettings({ sidebarCollapsed: false })}
            title="Expand sidebar"
            className="no-print absolute left-3 top-12 z-30 p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] text-neutral-600 dark:text-neutral-300 shadow-xs hover:bg-neutral-50 dark:hover:bg-neutral-800"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        {activeNote ? (
          splitNote && !distractionFree ? (
            <div ref={splitContainerRef} className="flex-1 flex min-h-0 overflow-hidden">
              <div
                style={{ width: `${Math.round(splitRatio * 1000) / 10}%` }}
                className="flex flex-col min-w-0 h-full overflow-hidden"
              >
                <NoteEditorCanvas key={`primary-${activeNote.id}`} note={activeNote} pane="primary" />
              </div>

              <div
                onPointerDown={startSplitResize}
                title="Drag to resize split panels"
                className="no-print w-1.5 shrink-0 bg-neutral-200 dark:bg-neutral-800 hover:bg-blue-500 cursor-col-resize transition-colors"
              />

              <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
                <NoteEditorCanvas key={`secondary-${splitNote.id}`} note={splitNote} pane="secondary" />
              </div>
            </div>
          ) : (
            <NoteEditorCanvas key={`primary-${activeNote.id}`} note={activeNote} pane="primary" />
          )
        ) : activeView.type === 'high-yield' ? (
          <HighYieldNotesView initialSubject={activeView.subject} />
        ) : activeView.type === 'graph' ? (
          <KnowledgeGraphView />
        ) : activeView.type === 'flashcards' ? (
          <FlashcardStudio />
        ) : (
          <FolderDashboard />
        )}
      </main>

      <AiAssistantDrawer />
      <AiFlashcardGeneratorModal />
      <CommandPaletteModal />
      <QuickCaptureModal />
      <GlobalSearchModal />
      <SettingsModal />
    </div>
  );
}

