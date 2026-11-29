import {
  Archive,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  FilePlus2,
  FolderPlus,
  GitFork,
  Globe,
  Hash,
  History,
  Home,
  Layers,
  Mic,
  MoreHorizontal,
  PanelLeftClose,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { LANGUAGE_LABELS, useTranslations, type AppLanguage } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { Folder } from '../types/remonote';
import { buildHighYieldHierarchy } from '../utils/highYieldEngine';
import { formatKeyCombo } from '../utils/shortcuts';
import { isCardDue, normalizeFlashcard } from '../utils/spacedRepetition';

const FOLDER_ICONS = ['📁', '🏥', '🫀', '🧠', '💊', '🩺', '🦴', '🧬', '⚡', '📈', '🔬', '📋'];
const FOLDER_COLORS = ['#2563EB', '#DC2626', '#16A34A', '#9333EA', '#EA580C', '#0891B2', '#4B5563'];

export const Sidebar: React.FC = () => {
  const {
    folders,
    notes,
    flashcards,
    settings,
    activeView,
    activeNoteId,
    highYieldCacheByNote,
    highYieldOverrides,
    setActiveView,
    openNote,
    createNote,
    createFolder,
    updateFolder,
    deleteFolder,
    duplicateFolder,
    toggleFolderExpanded,
    reorderFolders,
    moveNotesToFolder,
    updateSettings,
    setGlobalSearchOpen,
    setCommandPaletteOpen,
    rebuildHighYieldIndex,
    startLectureNote,
    setSettingsOpen,
    aiDrawerOpen,
    openAiAssistant,
    requestLiveAiContextCapture,
  } = useAppStore();

  const t = useTranslations(settings.language);

  const [newFolderModal, setNewFolderModal] = useState<{
    parentId: string | null;
    name: string;
    icon: string;
    color: string;
  } | null>(null);
  const [folderMenuId, setFolderMenuId] = useState<string | null>(null);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [tagsExpanded, setTagsExpanded] = useState(true);

  const activeNotes = useMemo(
    () => notes.filter((n) => !n.isTrashed && !n.isArchived),
    [notes]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of activeNotes) {
      for (const t of n.tags) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [activeNotes]);

  const noteCountByFolder = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of activeNotes) {
      if (n.folderId) map.set(n.folderId, (map.get(n.folderId) || 0) + 1);
    }
    return map;
  }, [activeNotes]);

  const childrenMap = useMemo(() => {
    const map = new Map<string | null, Folder[]>();
    const sorted = [...folders].sort((a, b) => a.order - b.order);
    for (const f of sorted) {
      const list = map.get(f.parentId) || [];
      list.push(f);
      map.set(f.parentId, list);
    }
    return map;
  }, [folders]);

  const trashedCount = useMemo(() => notes.filter((n) => n.isTrashed).length, [notes]);
  const archivedCount = useMemo(
    () => notes.filter((n) => n.isArchived && !n.isTrashed).length,
    [notes]
  );
  const favCount = useMemo(
    () => activeNotes.filter((n) => n.isFavorite).length,
    [activeNotes]
  );

  const highYieldSubjects = useMemo(
    () => buildHighYieldHierarchy(notes, folders, highYieldCacheByNote, highYieldOverrides),
    [notes, folders, highYieldCacheByNote, highYieldOverrides]
  );
  const highYieldTotalCount = useMemo(
    () => highYieldSubjects.reduce((sum, s) => sum + s.entryCount, 0),
    [highYieldSubjects]
  );

  const dueFlashcardCount = useMemo(() => {
    const now = Date.now();
    return flashcards.filter((c) => isCardDue(normalizeFlashcard(c, notes, folders), now)).length;
  }, [flashcards, notes, folders]);

  const aiShortcutLabel = useMemo(() => {
    const found = (settings.commandShortcuts || []).find((c) => c.id === 'openAiAssistant');
    return found ? formatKeyCombo(found.keyCombo) : 'Alt+G';
  }, [settings.commandShortcuts]);

  if (settings.sidebarCollapsed) return null;

  const renderFolderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const list = childrenMap.get(parentId) || [];
    return list.map((folder) => {
      const subFolders = childrenMap.get(folder.id) || [];
      const count = noteCountByFolder.get(folder.id) || 0;
      const isSelected = activeView.type === 'folder' && activeView.folderId === folder.id && !activeNoteId;
      const isDragTarget = dragOverFolderId === folder.id;

      return (
        <div key={folder.id}>
          <div
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-remonote-folder', folder.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverFolderId(folder.id);
            }}
            onDragLeave={() => setDragOverFolderId((prev) => (prev === folder.id ? null : prev))}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverFolderId(null);
              const draggedFolderId = e.dataTransfer.getData('application/x-remonote-folder');
              const draggedNoteIds = e.dataTransfer.getData('application/x-remonote-notes');
              if (draggedFolderId && draggedFolderId !== folder.id) {
                reorderFolders(draggedFolderId, folder.id);
              } else if (draggedNoteIds) {
                try {
                  const ids = JSON.parse(draggedNoteIds) as string[];
                  moveNotesToFolder(ids, folder.id);
                } catch {
                  // ignore
                }
              }
            }}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={`group relative flex items-center gap-1.5 pr-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
              isDragTarget
                ? 'bg-blue-100 dark:bg-blue-950/60 ring-1 ring-blue-500'
                : isSelected
                  ? 'bg-white dark:bg-[#232730] text-neutral-900 dark:text-neutral-100 font-semibold shadow-xs'
                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60'
            }`}
            onClick={() => setActiveView({ type: 'folder', folderId: folder.id })}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFolderExpanded(folder.id);
              }}
              className={`w-4 h-4 flex items-center justify-center rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 shrink-0 ${
                subFolders.length === 0 ? 'opacity-30' : ''
              }`}
            >
              {folder.isExpanded ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>

            <span className="text-sm shrink-0">{folder.icon}</span>

            {renamingFolderId === folder.id ? (
              <input
                autoFocus
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (renameValue.trim()) updateFolder(folder.id, { name: renameValue.trim() });
                    setRenamingFolderId(null);
                  } else if (e.key === 'Escape') {
                    setRenamingFolderId(null);
                  }
                }}
                onBlur={() => {
                  if (renameValue.trim()) updateFolder(folder.id, { name: renameValue.trim() });
                  setRenamingFolderId(null);
                }}
                className="flex-1 min-w-0 bg-white dark:bg-neutral-900 px-1.5 py-0.5 rounded border border-blue-500 outline-none text-xs"
              />
            ) : (
              <span className="flex-1 truncate">{folder.name}</span>
            )}

            {count > 0 && (
              <span className="text-[11px] text-neutral-400 tabular-nums shrink-0">{count}</span>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFolderMenuId(folderMenuId === folder.id ? null : folder.id);
              }}
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-neutral-300/60 dark:hover:bg-neutral-700 text-neutral-500 shrink-0"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {folderMenuId === folder.id && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-1 top-8 w-44 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-xl p-1 z-50 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    createNote({ folderId: folder.id });
                    setFolderMenuId(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <FilePlus2 className="w-3.5 h-3.5" /> {t.newNoteInside}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewFolderModal({
                      parentId: folder.id,
                      name: '',
                      icon: '📁',
                      color: folder.color,
                    });
                    setFolderMenuId(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <FolderPlus className="w-3.5 h-3.5" /> {t.newSubfolder}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingFolderId(folder.id);
                    setRenameValue(folder.name);
                    setFolderMenuId(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <Edit3 className="w-3.5 h-3.5" /> {t.rename}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    duplicateFolder(folder.id);
                    setFolderMenuId(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <Copy className="w-3.5 h-3.5" /> {t.duplicate}
                </button>
                <div className="px-2.5 py-1.5 flex items-center gap-1 flex-wrap border-t border-b border-neutral-100 dark:border-neutral-800 my-1">
                  {FOLDER_ICONS.slice(0, 6).map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => updateFolder(folder.id, { icon: ic })}
                      className="p-0.5 hover:scale-125 transition-transform"
                    >
                      {ic}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    deleteFolder(folder.id);
                    setFolderMenuId(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" /> {t.deleteFolder}
                </button>
              </div>
            )}
          </div>

          {folder.isExpanded && subFolders.length > 0 && (
            <div>{renderFolderTree(folder.id, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  const navItemClass = (active: boolean) =>
    `w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
      active
        ? 'bg-white dark:bg-[#232730] text-neutral-900 dark:text-neutral-100 font-semibold shadow-xs'
        : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60'
    }`;

  return (
    <aside className="no-print w-64 shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-[#F1F3F6] dark:bg-[#17191E] flex flex-col h-full select-none">
      {/* Brand Header */}
      <div className="px-3.5 py-3 flex items-center justify-between gap-2 border-b border-neutral-200/80 dark:border-neutral-800">
        <button
          type="button"
          onClick={() => setActiveView({ type: 'home' })}
          className="flex items-center gap-2 text-left min-w-0"
        >
          <div
            style={{ backgroundColor: settings.accentColor }}
            className="w-6 h-6 rounded-md text-white flex items-center justify-center font-bold text-xs shrink-0"
          >
            R
          </div>
          <span className="text-sm font-bold tracking-tight text-neutral-900 dark:text-neutral-100 whitespace-nowrap truncate">
            RemoNOTE
          </span>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ sidebarCollapsed: true })}
          title="Collapse sidebar"
          className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-neutral-800"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Actions */}
      <div className="p-2.5 space-y-1.5">
        <button
          type="button"
          onClick={() => createNote()}
          style={{ backgroundColor: settings.accentColor }}
          className="w-full py-2 px-3 rounded-lg text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
        >
          <FilePlus2 className="w-3.5 h-3.5" /> {t.newMedicalNote}
        </button>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="w-full py-1.5 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700/80 bg-white/80 dark:bg-neutral-900/50 text-xs text-neutral-500 dark:text-neutral-400 flex items-center justify-between hover:border-neutral-300 dark:hover:border-neutral-600 transition-colors"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5" /> {t.searchNotesPlaceholder}
          </span>
          <kbd className="text-[10px] font-mono opacity-70">⌘K</kbd>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => startLectureNote()}
            className="py-1.5 px-2 rounded-lg border border-neutral-200 dark:border-neutral-700/80 bg-white/70 dark:bg-neutral-900/40 text-[11px] font-medium text-neutral-700 dark:text-neutral-300 flex items-center justify-center gap-1 hover:bg-white dark:hover:bg-neutral-800 whitespace-nowrap"
          >
            <Mic className="w-3 h-3 text-emerald-600" /> {t.lectureMode}
          </button>
          <button
            type="button"
            onClick={() => setGlobalSearchOpen(true)}
            className="py-1.5 px-2 rounded-lg border border-neutral-200 dark:border-neutral-700/80 bg-white/70 dark:bg-neutral-900/40 text-[11px] font-medium text-neutral-700 dark:text-neutral-300 flex items-center justify-center gap-1 hover:bg-white dark:hover:bg-neutral-800 whitespace-nowrap"
          >
            <Search className="w-3 h-3 text-blue-600" /> Full Search
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeNoteId) requestLiveAiContextCapture('ai');
            else openAiAssistant({ context: null });
          }}
          className={`w-full py-1.5 px-2.5 rounded-lg border text-[11px] font-medium flex items-center justify-between transition-colors ${
            aiDrawerOpen
              ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
              : 'border-neutral-200 dark:border-neutral-700/80 bg-white/75 dark:bg-neutral-900/50 text-neutral-700 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800'
          }`}
        >
          <span className="flex items-center gap-1.5 truncate">
            <Bot className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="truncate">{t.aiAssistant}</span>
          </span>
          <kbd className="text-[10px] font-mono opacity-65 shrink-0">{aiShortcutLabel}</kbd>
        </button>
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-4">
        {/* Workspace Views */}
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => setActiveView({ type: 'home' })}
            className={navItemClass(activeView.type === 'home' && !activeNoteId)}
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">{t.home}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView({ type: 'all' })}
            className={navItemClass(activeView.type === 'all' && !activeNoteId)}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">{t.allNotes}</span>
            <span className="text-[11px] text-neutral-400 tabular-nums">{activeNotes.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView({ type: 'favorites' })}
            className={navItemClass(activeView.type === 'favorites' && !activeNoteId)}
          >
            <Star className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">{t.favorites}</span>
            {favCount > 0 && <span className="text-[11px] text-neutral-400 tabular-nums">{favCount}</span>}
          </button>
          <button
            type="button"
            onClick={() => setActiveView({ type: 'recent-opened' })}
            className={navItemClass(activeView.type === 'recent-opened' && !activeNoteId)}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">{t.recentlyOpened}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView({ type: 'recent-edited' })}
            className={navItemClass(activeView.type === 'recent-edited' && !activeNoteId)}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">{t.recentlyEdited}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView({ type: 'flashcards' })}
            className={navItemClass(activeView.type === 'flashcards' && !activeNoteId)}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">{t.flashcards}</span>
            <span className="text-[11px] text-neutral-400 tabular-nums">
              {dueFlashcardCount > 0 ? (
                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                  {dueFlashcardCount} due
                </span>
              ) : (
                flashcards.length
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView({ type: 'graph' })}
            className={navItemClass(activeView.type === 'graph' && !activeNoteId)}
          >
            <GitFork className="w-3.5 h-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span className="flex-1 text-left truncate">{t.knowledgeGraph}</span>
          </button>
        </div>

        {/* HIGH-YIELD NOTES */}
        <div>
          <div className="px-2.5 pb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-neutral-400 dark:text-neutral-500">
              {t.highYieldNotes}
            </span>
            <button
              type="button"
              onClick={rebuildHighYieldIndex}
              title={t.rebuildHighYield}
              className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-800"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setActiveView({ type: 'high-yield' })}
              className={navItemClass(
                activeView.type === 'high-yield' && !activeView.subject && !activeNoteId
              )}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span className="flex-1 text-left truncate">{t.allHighYield}</span>
              <span className="text-[11px] text-neutral-400 tabular-nums">
                {highYieldTotalCount}
              </span>
            </button>
            {highYieldSubjects.map((subj) => {
              const isSelected =
                activeView.type === 'high-yield' &&
                activeView.subject?.toLowerCase() === subj.name.toLowerCase() &&
                !activeNoteId;
              return (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => setActiveView({ type: 'high-yield', subject: subj.name })}
                  className={navItemClass(isSelected)}
                >
                  <span className="text-xs shrink-0">{subj.icon}</span>
                  <span className="flex-1 text-left truncate">{subj.name}</span>
                  <span className="text-[11px] text-neutral-400 tabular-nums">
                    {subj.entryCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Folders Tree */}
        <div>
          <div className="px-2.5 pb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
              {t.folders}
            </span>
            <button
              type="button"
              onClick={() =>
                setNewFolderModal({ parentId: null, name: '', icon: '📁', color: '#2563EB' })
              }
              title={t.createFolder}
              className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-800"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">{renderFolderTree(null)}</div>
        </div>

        {/* Tags */}
        {allTags.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setTagsExpanded((v) => !v)}
              className="w-full px-2.5 pb-1 flex items-center justify-between text-[11px] font-semibold text-neutral-400 dark:text-neutral-500"
            >
              <span>{t.tags}</span>
              {tagsExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
            {tagsExpanded && (
              <div className="space-y-0.5">
                {allTags.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveView({ type: 'tag', tag })}
                    className={navItemClass(
                      activeView.type === 'tag' && activeView.tag === tag && !activeNoteId
                    )}
                  >
                    <Hash className="w-3 h-3 shrink-0 opacity-60" />
                    <span className="flex-1 text-left truncate">{tag}</span>
                    <span className="text-[11px] text-neutral-400 tabular-nums">{count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quick Pinned Notes */}
        {activeNotes.some((n) => n.isPinned) && (
          <div>
            <div className="px-2.5 pb-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
              {t.pinned}
            </div>
            <div className="space-y-0.5">
              {activeNotes
                .filter((n) => n.isPinned)
                .map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openNote(n.id)}
                    className={navItemClass(activeNoteId === n.id)}
                  >
                    <span className="text-xs shrink-0">{n.icon || '📄'}</span>
                    <span className="flex-1 text-left truncate">{n.title}</span>
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Utility Links */}
      <div className="p-2 border-t border-neutral-200/80 dark:border-neutral-800 space-y-0.5">
        <button
          type="button"
          onClick={() => setActiveView({ type: 'archived' })}
          className={navItemClass(activeView.type === 'archived' && !activeNoteId)}
        >
          <Archive className="w-3.5 h-3.5 shrink-0" />
          <span className="flex-1 text-left truncate">{t.archived}</span>
          {archivedCount > 0 && <span className="text-[11px] text-neutral-400 tabular-nums">{archivedCount}</span>}
        </button>
        <button
          type="button"
          onClick={() => setActiveView({ type: 'trash' })}
          className={navItemClass(activeView.type === 'trash' && !activeNoteId)}
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span className="flex-1 text-left truncate">{t.trash}</span>
          {trashedCount > 0 && <span className="text-[11px] text-neutral-400 tabular-nums">{trashedCount}</span>}
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSettingsOpen(true, 'appearance')}
            className={`${navItemClass(false)} flex-1`}
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">{t.settings}</span>
          </button>
          <div className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white/70 dark:bg-neutral-900/50 text-[11px] text-neutral-600 dark:text-neutral-300 shrink-0">
            <Globe className="w-3 h-3 text-neutral-400" />
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as AppLanguage })}
              className="bg-transparent outline-none cursor-pointer font-semibold"
              title={t.languageLabel}
            >
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((code) => (
                <option key={code} value={code} className="bg-white dark:bg-neutral-900">
                  {code.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* New Folder Dialog */}
      {newFolderModal && (
        <div
          onClick={() => setNewFolderModal(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!newFolderModal.name.trim()) return;
              createFolder({
                name: newFolderModal.name.trim(),
                parentId: newFolderModal.parentId,
                icon: newFolderModal.icon,
                color: newFolderModal.color,
              });
              setNewFolderModal(null);
            }}
            className="w-full max-w-sm rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl p-5 space-y-4 text-xs"
          >
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {newFolderModal.parentId ? t.createSubfolder : t.createFolder}
            </h3>
            <input
              autoFocus
              type="text"
              value={newFolderModal.name}
              onChange={(e) => setNewFolderModal({ ...newFolderModal, name: e.target.value })}
              placeholder={t.folderNamePlaceholder}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
            />
            <div>
              <div className="text-[11px] text-neutral-500 mb-1.5">Icon</div>
              <div className="flex flex-wrap gap-1.5">
                {FOLDER_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setNewFolderModal({ ...newFolderModal, icon: ic })}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm border ${
                      newFolderModal.icon === ic
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40'
                        : 'border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-neutral-500 mb-1.5">Color</div>
              <div className="flex gap-2">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewFolderModal({ ...newFolderModal, color: c })}
                    style={{ backgroundColor: c }}
                    className={`w-5 h-5 rounded-full ${
                      newFolderModal.color === c ? 'ring-2 ring-offset-2 ring-blue-500' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setNewFolderModal(null)}
                className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
              >
                {t.createFolder}
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
};
