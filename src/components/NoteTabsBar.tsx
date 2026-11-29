import { Columns2, Pin, Plus, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

export function NoteTabsBar() {
  const {
    notes,
    folders,
    settings,
    activeNoteId,
    splitScreenNoteId,
    openNote,
    closeTab,
    reopenLastClosedTab,
    togglePinTab,
    reorderTabs,
    openInSplitScreen,
    closeSplitScreen,
    createNote,
  } = useAppStore();
  const { t } = useTranslation(settings.language);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const openTabs = settings.openTabs || [];
  const hasClosedHistory = (settings.closedTabHistory || []).some((id) =>
    notes.some((n) => n.id === id && !n.isTrashed)
  );

  if (openTabs.length === 0 && !hasClosedHistory) return null;

  return (
    <div className="no-print h-9 shrink-0 flex items-center gap-0.5 px-2 bg-neutral-100/90 dark:bg-[#13151A] border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto">
      <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto no-scrollbar">
        {openTabs.map((tab, index) => {
          const note = notes.find((n) => n.id === tab.noteId && !n.isTrashed);
          if (!note) return null;
          const folder = note.folderId ? folders.find((f) => f.id === note.folderId) : null;
          const isActive = activeNoteId === note.id;
          const isSplit = splitScreenNoteId === note.id;
          const isDragTarget = dragOverIdx === index && dragIdx !== null && dragIdx !== index;

          return (
            <div
              key={tab.noteId}
              draggable
              onDragStart={(e) => {
                setDragIdx(index);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', tab.noteId);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverIdx !== index) setDragOverIdx(index);
              }}
              onDragLeave={() => {
                if (dragOverIdx === index) setDragOverIdx(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== index) {
                  reorderTabs(dragIdx, index);
                }
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              onClick={() => openNote(note.id)}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  closeTab(note.id);
                }
              }}
              title={folder ? `${folder.name} / ${note.title}` : note.title}
              className={`group relative flex items-center gap-1.5 h-7 px-2.5 rounded-t-md border text-[12px] cursor-pointer select-none shrink-0 max-w-[210px] transition-colors ${
                isActive
                  ? 'bg-white dark:bg-[#1E2128] text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-neutral-700 border-b-white dark:border-b-[#1E2128] font-medium'
                  : 'bg-transparent hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60 text-neutral-600 dark:text-neutral-400 border-transparent'
              } ${isDragTarget ? 'ring-1 ring-blue-500' : ''}`}
            >
              <span className="text-[12px] leading-none shrink-0">
                {folder?.icon || note.icon || '📝'}
              </span>

              <span className="truncate flex-1 min-w-0">
                {note.title || 'Untitled Note'}
              </span>

              {isSplit && (
                <span className="text-[9px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 shrink-0">
                  Split
                </span>
              )}

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePinTab(note.id);
                  }}
                  title={tab.isPinned ? 'Unpin tab' : 'Pin tab'}
                  className={`p-0.5 rounded transition-opacity ${
                    tab.isPinned
                      ? 'text-amber-500 opacity-100'
                      : 'opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                </button>

                {!isActive && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isSplit) closeSplitScreen();
                      else openInSplitScreen(note.id);
                    }}
                    title={isSplit ? t('closeSplit') : t('splitScreen')}
                    className={`p-0.5 rounded transition-opacity ${
                      isSplit
                        ? 'text-blue-600 dark:text-blue-400 opacity-100'
                        : 'opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400'
                    }`}
                  >
                    <Columns2 className="w-3 h-3" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(note.id);
                  }}
                  title="Close tab"
                  className="p-0.5 rounded opacity-60 group-hover:opacity-100 text-neutral-400 hover:text-red-500 hover:bg-neutral-200/70 dark:hover:bg-neutral-700/70"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => createNote()}
          title={t('newMedicalNote')}
          className="h-6 w-6 flex items-center justify-center rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 shrink-0 ml-0.5"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {hasClosedHistory && (
        <button
          type="button"
          onClick={reopenLastClosedTab}
          title={t('reopenTab')}
          className="flex items-center gap-1 h-6 px-2 rounded text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          <span className="hidden sm:inline">{t('reopenTab')}</span>
        </button>
      )}
    </div>
  );
}
