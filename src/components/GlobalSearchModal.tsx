import { FileText, Folder as FolderIcon, History, Image as ImageIcon, Search, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

function extractHeadings(json: any): string[] {
  const out: string[] = [];
  const walk = (n: any) => {
    if (!n) return;
    if (n.type === 'heading') {
      const txt = (n.content || []).map((c: any) => c.text || '').join('');
      if (txt) out.push(txt);
    }
    if (Array.isArray(n.content)) n.content.forEach(walk);
  };
  walk(json);
  return out;
}

function extractTableText(json: any): string {
  const out: string[] = [];
  const walk = (n: any, inTable = false) => {
    if (!n) return;
    const isTable = inTable || n.type === 'table';
    if (isTable && n.type === 'text' && n.text) out.push(n.text);
    if (Array.isArray(n.content)) n.content.forEach((c: any) => walk(c, isTable));
  };
  walk(json);
  return out.join(' ');
}

function highlightMatch(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  const before = text.slice(Math.max(0, idx - 30), idx);
  const match = text.slice(idx, idx + query.length);
  const after = text.slice(idx + query.length, idx + query.length + 70);
  return (
    <>
      {idx > 30 ? '…' : ''}
      {before}
      <mark className="bg-amber-200 dark:bg-amber-500/40 text-neutral-900 dark:text-neutral-100 rounded px-0.5">
        {match}
      </mark>
      {after}
      {idx + query.length + 70 < text.length ? '…' : ''}
    </>
  );
}

export const GlobalSearchModal: React.FC = () => {
  const {
    globalSearchOpen,
    setGlobalSearchOpen,
    notes,
    folders,
    settings,
    openNote,
    searchHistory,
    addSearchTerm,
  } = useAppStore();

  const t = useTranslations(settings.language);

  const [query, setQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (globalSearchOpen) {
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [globalSearchOpen]);

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const allTags = useMemo(() => {
    const s = new Set<string>();
    notes.forEach((n) => !n.isTrashed && n.tags.forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [notes]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeNotes = notes.filter((n) => !n.isTrashed);

    return activeNotes
      .filter((n) => {
        if (folderFilter !== 'ALL' && n.folderId !== folderFilter) return false;
        if (tagFilter !== 'ALL' && !n.tags.includes(tagFilter)) return false;
        if (!q) return true;

        const folderName = n.folderId ? folderMap.get(n.folderId)?.name || '' : '';
        const headings = extractHeadings(n.contentJSON).join(' ');
        const tableText = extractTableText(n.contentJSON);
        const imageText = (n.floatingImages || [])
          .map((img) => `${img.caption} ${img.ocrText}`)
          .join(' ');
        const freeBoxText = (n.floatingTextBoxes || []).map((b) => b.text).join(' ');

        const haystack = `${n.title} ${n.subtitle} ${n.contentText} ${headings} ${tableText} ${n.tags.join(' ')} ${folderName} ${imageText} ${freeBoxText}`.toLowerCase();
        return haystack.includes(q);
      })
      .map((n) => {
        const imageText = (n.floatingImages || [])
          .map((img) => `${img.caption} ${img.ocrText}`)
          .join(' ');
        const freeBoxText = (n.floatingTextBoxes || []).map((b) => b.text).join(' ');
        const folderName = n.folderId ? folderMap.get(n.folderId)?.name || '' : '';
        const matchedInImage = Boolean(q && imageText.toLowerCase().includes(q));
        const matchedInBox = Boolean(q && freeBoxText.toLowerCase().includes(q));
        const snippetSource = matchedInImage
          ? imageText
          : matchedInBox
            ? freeBoxText
            : n.contentText || n.subtitle || '';
        return {
          note: n,
          folderName,
          matchedInImage,
          snippetSource,
        };
      })
      .slice(0, 30);
  }, [notes, query, folderFilter, tagFilter, folderMap]);

  if (!globalSearchOpen) return null;

  return (
    <div
      onClick={() => setGlobalSearchOpen(false)}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-16 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
      >
        {/* Search Input */}
        <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-3">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setGlobalSearchOpen(false);
              if (e.key === 'Enter' && results[0]) {
                addSearchTerm(query);
                openNote(results[0].note.id);
                setGlobalSearchOpen(false);
              }
            }}
            placeholder={t.globalSearchPlaceholder}
            className="flex-1 bg-transparent text-sm text-neutral-900 dark:text-neutral-100 outline-none placeholder:text-neutral-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="px-4 py-2 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-2 flex-wrap bg-neutral-50/70 dark:bg-neutral-900/40 text-xs">
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none"
          >
            <option value="ALL">{t.allFolders}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.icon} {f.name}
              </option>
            ))}
          </select>
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none"
          >
            <option value="ALL">{t.allTags}</option>
            {allTags.map((tItem) => (
              <option key={tItem} value={tItem}>
                #{tItem}
              </option>
            ))}
          </select>
          <span className="ml-auto text-[11px] text-neutral-400 tabular-nums">
            {results.length}
          </span>
        </div>

        {/* Recent Search Terms */}
        {!query && searchHistory.length > 0 && (
          <div className="px-4 py-2 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-2 flex-wrap text-xs">
            <History className="w-3.5 h-3.5 text-neutral-400" />
            {searchHistory.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300"
              >
                {term}
              </button>
            ))}
          </div>
        )}

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-500">
              {t.noSearchMatches}
            </div>
          ) : (
            results.map(({ note, folderName, matchedInImage, snippetSource }) => (
              <button
                key={note.id}
                type="button"
                onClick={() => {
                  if (query.trim()) addSearchTerm(query);
                  openNote(note.id);
                  setGlobalSearchOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800/80 transition-colors flex items-start gap-3"
              >
                <span className="text-lg shrink-0 mt-0.5">{note.icon || '📄'}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                      {highlightMatch(note.title, query)}
                    </span>
                    {matchedInImage && (
                      <span className="text-[11px] text-blue-600 dark:text-blue-400 flex items-center gap-1 shrink-0">
                        <ImageIcon className="w-3 h-3" /> Image OCR
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1 mt-0.5">
                    {highlightMatch(snippetSource, query)}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-neutral-400 mt-1">
                    {folderName && (
                      <span className="flex items-center gap-1">
                        <FolderIcon className="w-3 h-3" /> {folderName}
                      </span>
                    )}
                    {note.tags.length > 0 && (
                      <>
                        <span>·</span>
                        <span>{note.tags.join(' · ')}</span>
                      </>
                    )}
                    <span>·</span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <FileText className="w-3 h-3" /> {new Date(note.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
