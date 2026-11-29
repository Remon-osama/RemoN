import {
  Archive,
  CheckSquare,
  Copy,
  FilePlus2,
  FileText,
  Folder as FolderIcon,
  FolderInput,
  LayoutGrid,
  LayoutList,
  ListFilter,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { FolderViewMode, MedicalTemplate, Note, SortField } from '../types/remonote';
import { parseImportedFile } from '../utils/exportImport';
import { TemplatePickerModal } from './MedicalToolkitModals';

export const FolderDashboard: React.FC = () => {
  const {
    activeView,
    notes,
    folders,
    flashcards,
    settings,
    openNote,
    createNote,
    duplicateNote,
    moveNotesToFolder,
    trashNotes,
    restoreNotes,
    permanentlyDeleteNotes,
    archiveNotes,
    toggleFavorite,
    reorderNotes,
    setActiveView,
    updateFolder,
  } = useAppStore();

  const t = useTranslations(settings.language);

  const [viewMode, setViewMode] = useState<FolderViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortField>('updatedAt');
  const [localQuery, setLocalQuery] = useState('');
  const [filterFav, setFilterFav] = useState(false);
  const [filterTag, setFilterTag] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [moveTargetFolder, setMoveTargetFolder] = useState<string>('');
  const [confirmPermDelete, setConfirmPermDelete] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const currentFolder = useMemo(
    () =>
      activeView.type === 'folder'
        ? folders.find((f) => f.id === activeView.folderId) || null
        : null,
    [activeView, folders]
  );

  const subFolders = useMemo(
    () =>
      activeView.type === 'folder'
        ? folders
            .filter((f) => f.parentId === activeView.folderId)
            .sort((a, b) => a.order - b.order)
        : [],
    [activeView, folders]
  );

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);

  const baseNotes = useMemo(() => {
    switch (activeView.type) {
      case 'trash':
        return notes.filter((n) => n.isTrashed);
      case 'archived':
        return notes.filter((n) => n.isArchived && !n.isTrashed);
      case 'favorites':
        return notes.filter((n) => !n.isTrashed && !n.isArchived && n.isFavorite);
      case 'recent-opened':
        return [...notes.filter((n) => !n.isTrashed && !n.isArchived)].sort(
          (a, b) => b.lastOpenedAt - a.lastOpenedAt
        );
      case 'recent-edited':
        return [...notes.filter((n) => !n.isTrashed && !n.isArchived)].sort(
          (a, b) => b.updatedAt - a.updatedAt
        );
      case 'folder':
        return notes.filter(
          (n) => !n.isTrashed && !n.isArchived && n.folderId === activeView.folderId
        );
      case 'tag':
        return notes.filter(
          (n) => !n.isTrashed && !n.isArchived && n.tags.includes(activeView.tag)
        );
      case 'smart-collection': {
        const col = (settings.smartCollections || []).find(
          (c) => c.id === activeView.collectionId
        );
        if (!col) return notes.filter((n) => !n.isTrashed && !n.isArchived);

        // Expand selected folderIds to include descendant subfolders
        let folderScope: Set<string> | null = null;
        if (col.folderIds.length > 0) {
          folderScope = new Set(col.folderIds);
          let added = true;
          while (added) {
            added = false;
            for (const f of folders) {
              if (f.parentId && folderScope.has(f.parentId) && !folderScope.has(f.id)) {
                folderScope.add(f.id);
                added = true;
              }
            }
          }
        }
        const cutoff =
          col.modifiedWithinDays !== null
            ? Date.now() - col.modifiedWithinDays * 24 * 60 * 60 * 1000
            : null;

        return notes.filter((n) => {
          if (n.isTrashed || n.isArchived) return false;
          if (folderScope && (!n.folderId || !folderScope.has(n.folderId))) return false;
          if (col.tags.length > 0 && !col.tags.some((tg) => n.tags.includes(tg))) return false;
          if (cutoff !== null && n.updatedAt < cutoff) return false;
          if (col.onlyHighYield && !n.isHighYield) return false;
          if (col.onlyUnfinished && !n.isUnfinished) return false;
          if (col.onlyFavorites && !n.isFavorite) return false;
          return true;
        });
      }
      default:
        return notes.filter((n) => !n.isTrashed && !n.isArchived);
    }
  }, [activeView, notes, folders, settings.smartCollections]);

  const availableTags = useMemo(() => {
    const s = new Set<string>();
    baseNotes.forEach((n) => n.tags.forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [baseNotes]);

  const displayedNotes = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    const list = baseNotes.filter((n) => {
      if (filterFav && !n.isFavorite) return false;
      if (filterTag !== 'ALL' && !n.tags.includes(filterTag)) return false;
      if (q) {
        const match =
          n.title.toLowerCase().includes(q) ||
          n.subtitle.toLowerCase().includes(q) ||
          n.contentText.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });

    if (activeView.type === 'recent-opened' || activeView.type === 'recent-edited') {
      return list;
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'createdAt') return b.createdAt - a.createdAt;
      if (sortBy === 'order') return a.order - b.order;
      return b.updatedAt - a.updatedAt;
    });
  }, [baseNotes, localQuery, filterFav, filterTag, sortBy, activeView.type]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const f of files) {
      const parsed = await parseImportedFile(f);
      const plainText = parsed.html
        ? parsed.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
        : parsed.text || '';
      createNote({
        folderId: currentFolder?.id ?? null,
        title: parsed.title,
        initialHTML: parsed.html,
        contentText: plainText,
      });
    }
    e.target.value = '';
  };

  const viewTitle = (() => {
    switch (activeView.type) {
      case 'home':
        return t.workspaceTitle;
      case 'all':
        return t.allMedicalNotes;
      case 'favorites':
        return t.favoriteNotes;
      case 'recent-opened':
        return t.recentlyOpened;
      case 'recent-edited':
        return t.recentlyEdited;
      case 'archived':
        return t.archivedNotes;
      case 'trash':
        return t.trashRecovery;
      case 'tag':
        return `#${activeView.tag}`;
      case 'smart-collection': {
        const col = (settings.smartCollections || []).find(
          (c) => c.id === activeView.collectionId
        );
        return col ? `${col.icon} ${col.name}` : t.smartCollections;
      }
      case 'folder':
        return currentFolder?.name || t.folders;
      default:
        return t.allNotes;
    }
  })();

  const handleCreateFromTemplate = (tpl: MedicalTemplate) => {
    createNote({
      folderId: currentFolder?.id ?? null,
      templateId: tpl.id,
      title: `${tpl.name}`,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFBFC] dark:bg-[#14161A]">
      <div className="max-w-6xl mx-auto p-6 lg:p-10 space-y-6">
        {/* Header / Folder Dashboard Hero */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex items-center gap-3">
              {currentFolder && <span className="text-3xl">{currentFolder.icon}</span>}
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
                {viewTitle}
              </h1>
            </div>
            {currentFolder ? (
              <input
                type="text"
                value={currentFolder.description}
                onChange={(e) => updateFolder(currentFolder.id, { description: e.target.value })}
                placeholder="..."
                className="w-full max-w-xl bg-transparent text-sm text-neutral-500 dark:text-neutral-400 outline-none border-b border-transparent focus:border-neutral-300 dark:focus:border-neutral-700"
              />
            ) : (
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                {activeView.type === 'home'
                  ? t.workspaceSubtitle
                  : activeView.type === 'trash'
                    ? t.trashDesc
                    : `${displayedNotes.length} ${t.notesCount}`}
              </p>
            )}
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums pt-1">
              <span>{displayedNotes.length} {t.notesCount}</span>
              {currentFolder && (
                <>
                  <span>·</span>
                  <span>{subFolders.length} {t.subfoldersCount}</span>
                </>
              )}
              {activeView.type === 'home' && (
                <>
                  <span>·</span>
                  <span>{folders.length} {t.foldersCount}</span>
                  <span>·</span>
                  <span>{flashcards.length} {t.flashcardsCount}</span>
                </>
              )}
            </div>
          </div>

          {activeView.type !== 'trash' && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <label className="px-3 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" /> {t.importFile}
                <input
                  type="file"
                  multiple
                  accept=".docx,.md,.markdown,.html,.htm,.txt"
                  onChange={handleImportFiles}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setTemplateModalOpen(true)}
                className="px-3 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" /> {t.fromTemplate}
              </button>
              <button
                type="button"
                onClick={() => createNote({ folderId: currentFolder?.id ?? null })}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1.5 whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" /> {t.newNote}
              </button>
            </div>
          )}
        </div>

        {/* Subfolders Grid inside Folder Dashboard */}
        {subFolders.length > 0 && (
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              {t.subfolders}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {subFolders.map((sf) => {
                const count = notes.filter(
                  (n) => !n.isTrashed && !n.isArchived && n.folderId === sf.id
                ).length;
                return (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => setActiveView({ type: 'folder', folderId: sf.id })}
                    className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] hover:border-blue-400 text-left transition-colors flex items-center gap-3"
                  >
                    <span className="text-xl shrink-0">{sf.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                        {sf.name}
                      </div>
                      <div className="text-[11px] text-neutral-400 tabular-nums">{count} {t.notesCount}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Controls Bar: Search within view, Filter, Sort, Layout Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24]">
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder={t.filterInView}
              className="flex-1 bg-transparent text-xs outline-none text-neutral-900 dark:text-neutral-100"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setFilterFav((f) => !f)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
                filterFav
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                  : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] text-neutral-600 dark:text-neutral-300'
              }`}
            >
              <Star className="w-3.5 h-3.5" /> {t.favorites}
            </button>

            {availableTags.length > 0 && (
              <select
                value={filterTag}
                onChange={(e) => setFilterTag(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg text-xs border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24]"
              >
                <option value="ALL">{t.allTags}</option>
                {availableTags.map((tItem) => (
                  <option key={tItem} value={tItem}>
                    #{tItem}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-1 px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] text-xs">
              <ListFilter className="w-3.5 h-3.5 text-neutral-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortField)}
                className="bg-transparent outline-none"
              >
                <option value="updatedAt">{t.lastModified}</option>
                <option value="createdAt">{t.dateCreated}</option>
                <option value="title">{t.titleAZ}</option>
                <option value="order">{t.manualOrder}</option>
              </select>
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-neutral-200/70 dark:bg-neutral-800">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[#1B1E24] shadow-xs text-neutral-900 dark:text-neutral-100'
                    : 'text-neutral-500'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-[#1B1E24] shadow-xs text-neutral-900 dark:text-neutral-100'
                    : 'text-neutral-500'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compact')}
                className={`px-2 py-1 rounded-md text-[11px] font-medium ${
                  viewMode === 'compact'
                    ? 'bg-white dark:bg-[#1B1E24] shadow-xs text-neutral-900 dark:text-neutral-100'
                    : 'text-neutral-500'
                }`}
              >
                {t.compact}
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Selection Action Bar */}
        {selectedIds.size > 0 && (
          <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/35 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-semibold text-blue-800 dark:text-blue-200 tabular-nums">
              {selectedIds.size} {t.selected}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {activeView.type === 'trash' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      restoreNotes(Array.from(selectedIds));
                      setSelectedIds(new Set());
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> {t.restore}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPermDelete(true)}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-medium flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> {t.deleteForever}
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1">
                    <select
                      value={moveTargetFolder}
                      onChange={(e) => setMoveTargetFolder(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                    >
                      <option value="">{t.moveToFolder}</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.icon} {f.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!moveTargetFolder}
                      onClick={() => {
                        if (!moveTargetFolder) return;
                        moveNotesToFolder(Array.from(selectedIds), moveTargetFolder);
                        setSelectedIds(new Set());
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white disabled:opacity-40 flex items-center gap-1"
                    >
                      <FolderInput className="w-3.5 h-3.5" /> {t.move}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      Array.from(selectedIds).forEach((id) => duplicateNote(id));
                      setSelectedIds(new Set());
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" /> {t.duplicate}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      archiveNotes(Array.from(selectedIds), activeView.type !== 'archived');
                      setSelectedIds(new Set());
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 flex items-center gap-1"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    {activeView.type === 'archived' ? t.unarchive : t.archive}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      trashNotes(Array.from(selectedIds));
                      setSelectedIds(new Set());
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> {t.trash}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-2.5 py-1.5 text-neutral-600 dark:text-neutral-300 hover:underline"
              >
                {t.clear}
              </button>
            </div>
          </div>
        )}

        {/* Notes Collection */}
        {displayedNotes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 py-16 text-center space-y-3">
            <FileText className="w-8 h-8 text-neutral-400 mx-auto" />
            <div className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              {t.noNotesYet}
            </div>
            {activeView.type !== 'trash' && (
              <button
                type="button"
                onClick={() => createNote({ folderId: currentFolder?.id ?? null })}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
              >
                {t.createFirstNote}
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                folderName={note.folderId ? folderMap.get(note.folderId)?.name : undefined}
                selected={selectedIds.has(note.id)}
                onToggleSelect={() => toggleSelect(note.id)}
                onOpen={() => openNote(note.id)}
                onToggleFavorite={() => toggleFavorite(note.id)}
                onReorderDrop={(draggedId) => {
                  const ids = displayedNotes.map((n) => n.id);
                  const fromIdx = ids.indexOf(draggedId);
                  const toIdx = ids.indexOf(note.id);
                  if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
                    ids.splice(fromIdx, 1);
                    ids.splice(toIdx, 0, draggedId);
                    reorderNotes(ids);
                  }
                }}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] divide-y divide-neutral-200 dark:divide-neutral-800 overflow-hidden">
            {displayedNotes.map((note) => {
              const folderName = note.folderId ? folderMap.get(note.folderId)?.name : undefined;
              const isSelected = selectedIds.has(note.id);
              return (
                <div
                  key={note.id}
                  draggable
                  onDragStart={(e) => {
                    const ids = isSelected ? Array.from(selectedIds) : [note.id];
                    e.dataTransfer.setData('application/x-remonote-notes', JSON.stringify(ids));
                    e.dataTransfer.setData('application/x-remonote-note-single', note.id);
                  }}
                  onClick={() => openNote(note.id)}
                  className={`px-4 ${
                    viewMode === 'compact' ? 'py-2' : 'py-3'
                  } flex items-center gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 cursor-pointer transition-colors`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(note.id);
                    }}
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-neutral-300 dark:border-neutral-600'
                    }`}
                  >
                    {isSelected && <CheckSquare className="w-3 h-3" />}
                  </button>
                  <span className="text-base shrink-0">{note.icon || '📄'}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                      {note.title}
                    </div>
                    {viewMode === 'list' && note.subtitle && (
                      <div className="text-xs text-neutral-500 truncate">{note.subtitle}</div>
                    )}
                  </div>
                  <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-400 shrink-0">
                    {folderName && (
                      <span className="flex items-center gap-1">
                        <FolderIcon className="w-3 h-3" /> {folderName}
                      </span>
                    )}
                    {note.tags.length > 0 && <span>· {note.tags.join(' · ')}</span>}
                    <span className="tabular-nums">
                      · {new Date(note.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(note.id);
                    }}
                    className={`p-1 rounded ${
                      note.isFavorite ? 'text-amber-500' : 'text-neutral-300 dark:text-neutral-600 hover:text-amber-500'
                    }`}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Permanent Delete Confirmation */}
      {confirmPermDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] p-5 space-y-4 shadow-2xl">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Permanently Delete {selectedIds.size} Note(s)?
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              This action cannot be undone. All content and diagrams inside the selected notes will be permanently erased.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPermDelete(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  permanentlyDeleteNotes(Array.from(selectedIds));
                  setSelectedIds(new Set());
                  setConfirmPermDelete(false);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {templateModalOpen && (
        <TemplatePickerModal
          mode="create"
          onSelectTemplate={handleCreateFromTemplate}
          onClose={() => setTemplateModalOpen(false)}
        />
      )}
    </div>
  );
};

const NoteCard: React.FC<{
  note: Note;
  folderName?: string;
  selected: boolean;
  onToggleSelect: () => void;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onReorderDrop: (draggedId: string) => void;
}> = ({
  note,
  folderName,
  selected,
  onToggleSelect,
  onOpen,
  onToggleFavorite,
  onReorderDrop,
}) => {
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-remonote-notes', JSON.stringify([note.id]));
        e.dataTransfer.setData('application/x-remonote-note-single', note.id);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const dragged = e.dataTransfer.getData('application/x-remonote-note-single');
        if (dragged) onReorderDrop(dragged);
      }}
      onClick={onOpen}
      className={`group rounded-xl border p-4 bg-white dark:bg-[#1B1E24] cursor-pointer transition-colors flex flex-col justify-between gap-3 ${
        selected
          ? 'border-blue-500 ring-1 ring-blue-500'
          : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <input
              type="checkbox"
              checked={selected}
              onClick={(e) => e.stopPropagation()}
              onChange={onToggleSelect}
              className="accent-blue-600 rounded cursor-pointer"
            />
            <span className="text-lg shrink-0">{note.icon || '📄'}</span>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {note.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            className={`p-1 rounded shrink-0 ${
              note.isFavorite
                ? 'text-amber-500'
                : 'text-neutral-300 dark:text-neutral-600 opacity-0 group-hover:opacity-100 hover:text-amber-500'
            }`}
          >
            <Star className="w-4 h-4 fill-current" />
          </button>
        </div>

        <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
          {note.subtitle || note.contentText || 'Empty note — click to start writing...'}
        </p>
      </div>

      <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2 text-[11px] text-neutral-400">
        <div className="truncate">
          {folderName && <span>{folderName}</span>}
          {folderName && note.tags.length > 0 && <span> · </span>}
          {note.tags.length > 0 && <span>{note.tags.join(' · ')}</span>}
        </div>
        <span className="tabular-nums shrink-0">
          {new Date(note.updatedAt).toLocaleDateString()}
        </span>
      </div>
    </div>
  );
};
