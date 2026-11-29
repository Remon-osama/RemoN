import {
  Bot,
  Columns2,
  Download,
  FilePlus2,
  Folder,
  FolderPlus,
  GitFork,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Mic,
  Moon,
  PanelTop,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Table,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { formatKeyCombo } from '../utils/shortcuts';

interface PaletteItem {
  id: string;
  category: 'command' | 'note' | 'folder';
  title: string;
  subtitle?: string;
  shortcut?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPaletteModal() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    notes,
    folders,
    activeNoteId,
    splitScreenNoteId,
    distractionFree,
    settings,
    createNote,
    createFolder,
    openNote,
    setActiveView,
    setGlobalSearchOpen,
    setQuickCaptureOpen,
    setSettingsOpen,
    setDistractionFree,
    openInSplitScreen,
    closeSplitScreen,
    reopenLastClosedTab,
    startLectureNote,
    updateSettings,
    toggleRibbon,
    triggerEditorAction,
    requestLiveAiContextCapture,
    openAiAssistant,
    openFlashcardGenerator,
  } = useAppStore();

  const { t } = useTranslation(settings.language);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [newFolderPrompt, setNewFolderPrompt] = useState(false);
  const [folderNameInput, setFolderNameInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
      setNewFolderPrompt(false);
      setFolderNameInput('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const shortcutFor = (actionId: string) => {
    const found = (settings.commandShortcuts || []).find((c) => c.id === actionId);
    return found ? formatKeyCombo(found.keyCombo) : undefined;
  };

  const items: PaletteItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    const hasActiveNote = Boolean(
      activeNoteId && notes.some((n) => n.id === activeNoteId && !n.isTrashed)
    );

    const commands: PaletteItem[] = [
      {
        id: 'cmd-new-note',
        category: 'command',
        title: t('newMedicalNote'),
        subtitle: 'Create a blank medical note immediately',
        icon: <FilePlus2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        run: () => {
          createNote();
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-quick-capture',
        category: 'command',
        title: t('quickCapture'),
        subtitle: 'Jot down a clinical thought without leaving context',
        shortcut: shortcutFor('quickCapture'),
        icon: <Zap className="w-4 h-4 text-amber-500" />,
        run: () => {
          setCommandPaletteOpen(false);
          setQuickCaptureOpen(true);
        },
      },
      {
        id: 'cmd-lecture-mode',
        category: 'command',
        title: t('lectureMode'),
        subtitle: 'Start fast lecture / rotation capture note',
        shortcut: shortcutFor('lectureMode'),
        icon: <Mic className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        run: () => {
          startLectureNote();
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-new-folder',
        category: 'command',
        title: t('createFolder'),
        subtitle: 'Organize notes by specialty or rotation',
        icon: <FolderPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
        run: () => {
          setNewFolderPrompt(true);
        },
      },
      {
        id: 'cmd-search-notes',
        category: 'command',
        title: 'Search Notes & Diagrams',
        subtitle: 'Full-text search across notes, headings, tables, and OCR',
        icon: <Search className="w-4 h-4 text-neutral-500" />,
        run: () => {
          setCommandPaletteOpen(false);
          setGlobalSearchOpen(true);
        },
      },
      {
        id: 'cmd-focus-mode',
        category: 'command',
        title: distractionFree ? 'Exit Focus Mode' : 'Activate Focus Mode',
        subtitle: 'Hide sidebars and tabs for distraction-free writing',
        shortcut: shortcutFor('focusMode'),
        icon: <Maximize2 className="w-4 h-4 text-violet-600 dark:text-violet-400" />,
        run: () => {
          setDistractionFree(!distractionFree);
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-split-screen',
        category: 'command',
        title: splitScreenNoteId ? t('closeSplit') : 'Toggle Split-Screen Editing',
        subtitle: 'Compare two medical notes side by side',
        icon: <Columns2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        run: () => {
          if (splitScreenNoteId) {
            closeSplitScreen();
          } else {
            const candidate =
              notes.find((n) => !n.isTrashed && n.id !== activeNoteId) || null;
            if (candidate) openInSplitScreen(candidate.id);
          }
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-toggle-ribbon',
        category: 'command',
        title: settings.ribbonHidden ? t('showRibbon') : t('hideRibbon'),
        subtitle: 'Toggle main editing ribbon toolbar visibility',
        shortcut: shortcutFor('toggleRibbon'),
        icon: <PanelTop className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
        run: () => {
          toggleRibbon();
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-high-yield-notes',
        category: 'command',
        title: 'Open High-Yield Notes',
        subtitle: 'Browse synchronized highlights & colored points across all subjects',
        icon: <Sparkles className="w-4 h-4 text-amber-500" />,
        run: () => {
          setActiveView({ type: 'high-yield' });
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-knowledge-graph',
        category: 'command',
        title: `Open ${t('knowledgeGraph')}`,
        subtitle: 'Visualize interconnected notes, [[links]], and tags',
        shortcut: shortcutFor('knowledgeGraph'),
        icon: <GitFork className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        run: () => {
          setActiveView({ type: 'graph' });
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-ai-assistant',
        category: 'command',
        title: 'Open Gemini AI Assistant',
        subtitle: 'Ask questions, upload images, or study with your open note context',
        shortcut: shortcutFor('openAiAssistant'),
        icon: <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
        run: () => {
          setCommandPaletteOpen(false);
          if (hasActiveNote) requestLiveAiContextCapture('ai');
          else openAiAssistant({ context: null });
        },
      },
      {
        id: 'cmd-ai-flashcard',
        category: 'command',
        title: 'Generate Medical Flashcard with AI',
        subtitle: 'Create an editable flashcard from selected text or diagram',
        shortcut: shortcutFor('generateFlashcard'),
        icon: <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        run: () => {
          setCommandPaletteOpen(false);
          if (hasActiveNote) requestLiveAiContextCapture('flashcard');
          else openFlashcardGenerator({ mode: 'empty-guide', context: null });
        },
      },
      {
        id: 'cmd-study-center',
        category: 'command',
        title: 'Open Study Center / Flashcards',
        subtitle: 'Review active-recall flashcards and Anki export',
        icon: <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        run: () => {
          setActiveView({ type: 'flashcards' });
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-theme-toggle',
        category: 'command',
        title:
          settings.theme === 'dark'
            ? 'Switch Theme to Light Mode'
            : settings.theme === 'light'
              ? 'Switch Theme to Dark Mode'
              : 'Switch Theme (Light / Dark)',
        subtitle: `Current: ${settings.theme}`,
        icon:
          settings.theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-500" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-500" />
          ),
        run: () => {
          const next = settings.theme === 'dark' ? 'light' : 'dark';
          updateSettings({ theme: next });
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-reopen-tab',
        category: 'command',
        title: t('reopenTab'),
        subtitle: 'Restore the most recently closed note tab',
        shortcut: shortcutFor('reopenClosedTab'),
        icon: <RotateCcw className="w-4 h-4 text-neutral-500" />,
        run: () => {
          reopenLastClosedTab();
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'cmd-settings',
        category: 'command',
        title: t('settings'),
        subtitle: 'Shortcuts, spellcheck, backups, and appearance',
        icon: <Settings className="w-4 h-4 text-neutral-500" />,
        run: () => {
          setCommandPaletteOpen(false);
          setSettingsOpen(true);
        },
      },
    ];

    if (hasActiveNote) {
      commands.splice(
        4,
        0,
        {
          id: 'cmd-insert-image',
          category: 'command',
          title: 'Insert Image into Active Note',
          subtitle: 'Add inline diagram or clinical photo',
          icon: <ImageIcon className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
          run: () => {
            setCommandPaletteOpen(false);
            triggerEditorAction('insertImage');
          },
        },
        {
          id: 'cmd-insert-table',
          category: 'command',
          title: 'Insert Table into Active Note',
          subtitle: 'Insert a 3×3 comparison table',
          icon: <Table className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
          run: () => {
            setCommandPaletteOpen(false);
            triggerEditorAction('insertTable');
          },
        },
        {
          id: 'cmd-export-pdf',
          category: 'command',
          title: 'Export Active Note (PDF / Print)',
          subtitle: 'Open formatted print/PDF preview',
          icon: <Download className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
          run: () => {
            setCommandPaletteOpen(false);
            triggerEditorAction('exportPDF');
          },
        }
      );
    }

    for (const cmd of commands) {
      if (
        !q ||
        cmd.title.toLowerCase().includes(q) ||
        (cmd.subtitle || '').toLowerCase().includes(q)
      ) {
        list.push(cmd);
      }
    }

    const folderItems = folders
      .filter((f) => !q || f.name.toLowerCase().includes(q))
      .slice(0, q ? 8 : 3)
      .map((f): PaletteItem => ({
        id: `fld-${f.id}`,
        category: 'folder',
        title: `Open Folder: ${f.name}`,
        subtitle: f.description || 'Medical specialty folder',
        icon: <Folder className="w-4 h-4 text-amber-500" />,
        run: () => {
          setActiveView({ type: 'folder', folderId: f.id });
          setCommandPaletteOpen(false);
        },
      }));

    const noteItems = notes
      .filter(
        (n) =>
          !n.isTrashed &&
          (!q ||
            n.title.toLowerCase().includes(q) ||
            n.tags.some((tg) => tg.toLowerCase().includes(q)))
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, q ? 12 : 5)
      .map((n): PaletteItem => {
        const fld = n.folderId ? folders.find((f) => f.id === n.folderId) : null;
        return {
          id: `note-${n.id}`,
          category: 'note',
          title: n.title || 'Untitled Note',
          subtitle: fld ? `${fld.name}${n.tags.length ? ` · #${n.tags.join(' #')}` : ''}` : 'Unfiled',
          icon: <span className="text-sm leading-none">{n.icon || '📝'}</span>,
          run: () => {
            openNote(n.id);
            setCommandPaletteOpen(false);
          },
        };
      });

    return [...list, ...folderItems, ...noteItems];
  }, [
    query,
    notes,
    folders,
    activeNoteId,
    splitScreenNoteId,
    distractionFree,
    settings.theme,
    settings.commandShortcuts,
    t,
  ]);

  useEffect(() => {
    setSelectedIndex((idx) => Math.min(idx, Math.max(0, items.length - 1)));
  }, [items.length]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#1B1E25] border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[72vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {newFolderPrompt ? (
          <form
            className="p-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!folderNameInput.trim()) return;
              const fld = createFolder({ name: folderNameInput.trim() });
              setActiveView({ type: 'folder', folderId: fld.id });
              setCommandPaletteOpen(false);
            }}
          >
            <div className="flex items-center gap-2 text-sm font-medium text-neutral-900 dark:text-neutral-100">
              <FolderPlus className="w-4 h-4 text-blue-600" />
              <span>{t('createFolder')}</span>
            </div>
            <input
              autoFocus
              value={folderNameInput}
              onChange={(e) => setFolderNameInput(e.target.value)}
              placeholder={t('folderNamePlaceholder')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14161A] focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderPrompt(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                {t('createFolder')}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIndex((i) =>
                      items.length ? (i - 1 + items.length) % items.length : 0
                    );
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    items[selectedIndex]?.run();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setCommandPaletteOpen(false);
                  }
                }}
                placeholder={t('commandPalettePlaceholder')}
                className="flex-1 bg-transparent text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
              />
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-neutral-200 dark:border-neutral-700 text-neutral-500">
                ESC
              </kbd>
            </div>

            <div className="overflow-y-auto p-1.5 space-y-0.5">
              {items.length === 0 ? (
                <div className="py-10 text-center text-xs text-neutral-400">
                  {t('noSearchMatches')}
                </div>
              ) : (
                items.map((item, idx) => {
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => item.run()}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-neutral-900 dark:text-neutral-100'
                          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                      }`}
                    >
                      <span className="w-5 h-5 flex items-center justify-center shrink-0">
                        {item.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-medium truncate">{item.title}</div>
                        {item.subtitle && (
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.shortcut && (
                          <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-500">
                            {item.shortcut}
                          </kbd>
                        )}
                        <span className="text-[10px] uppercase tracking-wider text-neutral-400">
                          {item.category}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
