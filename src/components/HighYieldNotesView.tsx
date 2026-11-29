import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Edit3,
  EyeOff,
  FolderCog,
  Highlighter,
  Layers,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type {
  HighYieldBulletNode,
  HighYieldSubjectGroup,
  HighYieldTopicGroup,
} from '../types/remonote';
import { buildHighYieldHierarchy } from '../utils/highYieldEngine';
import { buildContextFromNoteAndBullet } from '../utils/noteContextExtractor';

interface HighYieldNotesViewProps {
  initialSubject?: string;
}

export const HighYieldNotesView: React.FC<HighYieldNotesViewProps> = ({ initialSubject }) => {
  const {
    notes,
    folders,
    settings,
    highYieldCacheByNote,
    highYieldOverrides,
    rebuildHighYieldIndex,
    assignHighYieldNoteTopic,
    updateHighYieldEntryOverride,
    resetHighYieldEntryOverride,
    jumpToHighYieldSource,
    openNote,
    openFlashcardGenerator,
  } = useAppStore();

  const t = useTranslations(settings.language);

  const [selectedSubject, setSelectedSubject] = useState<string>(initialSubject || 'ALL');
  const [markFilter, setMarkFilter] = useState<'all' | 'highlight' | 'color'>('all');
  const [query, setQuery] = useState('');
  const [collapsedSubjects, setCollapsedSubjects] = useState<Set<string>>(new Set());
  const [collapsedTopics, setCollapsedTopics] = useState<Set<string>>(new Set());
  const [editingBullet, setEditingBullet] = useState<{
    id: string;
    text: string;
    subtopic: string;
    sourceText: string;
  } | null>(null);
  const [assigningTopic, setAssigningTopic] = useState<{
    noteId: string;
    noteTitle: string;
    subjectName: string;
    topicName: string;
  } | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSubject(initialSubject || 'ALL');
  }, [initialSubject]);

  const subjects = useMemo(
    () => buildHighYieldHierarchy(notes, folders, highYieldCacheByNote, highYieldOverrides),
    [notes, folders, highYieldCacheByNote, highYieldOverrides]
  );

  const totalEntries = useMemo(
    () => subjects.reduce((sum, s) => sum + s.entryCount, 0),
    [subjects]
  );

  const hiddenCount = useMemo(
    () =>
      Object.values(highYieldOverrides.entryEdits).filter((edit) => Boolean(edit.hidden)).length,
    [highYieldOverrides.entryEdits]
  );

  const filterBulletTree = (
    nodes: HighYieldBulletNode[],
    q: string
  ): HighYieldBulletNode[] => {
    const out: HighYieldBulletNode[] = [];
    for (const node of nodes) {
      const filteredChildren = filterBulletTree(node.children, q);
      const markOk =
        markFilter === 'all' ||
        (markFilter === 'highlight' &&
          (node.markKind === 'highlight' || node.markKind === 'both')) ||
        (markFilter === 'color' && (node.markKind === 'color' || node.markKind === 'both'));
      const queryOk =
        !q ||
        node.text.toLowerCase().includes(q) ||
        node.sourceNoteTitle.toLowerCase().includes(q);

      if ((markOk && queryOk) || filteredChildren.length > 0) {
        out.push({
          ...node,
          children: filteredChildren,
        });
      }
    }
    return out;
  };

  const filteredSubjects: HighYieldSubjectGroup[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    return subjects
      .filter(
        (s) =>
          selectedSubject === 'ALL' ||
          s.name.toLowerCase() === selectedSubject.toLowerCase()
      )
      .map((s) => {
        const topics: HighYieldTopicGroup[] = s.topics
          .map((tp) => {
            const topicMatches = q && tp.title.toLowerCase().includes(q);
            const subtopics = tp.subtopics
              .map((sub) => {
                const subMatches = q && sub.title.toLowerCase().includes(q);
                const bullets = filterBulletTree(
                  sub.bullets,
                  topicMatches || subMatches ? '' : q
                );
                return { ...sub, bullets };
              })
              .filter((sub) => sub.bullets.length > 0);
            const entryCount = subtopics.reduce(
              (acc, sub) =>
                acc +
                sub.bullets.reduce((bAcc, b) => bAcc + 1 + b.children.length, 0),
              0
            );
            return { ...tp, subtopics, entryCount };
          })
          .filter((tp) => tp.subtopics.length > 0);

        const entryCount = topics.reduce((acc, tp) => acc + tp.entryCount, 0);
        return { ...s, topics, entryCount };
      })
      .filter((s) => s.topics.length > 0);
  }, [subjects, selectedSubject, markFilter, query]);

  const toggleSubject = (id: string) => {
    setCollapsedSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleTopic = (id: string) => {
    setCollapsedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setCollapsedSubjects(new Set());
    setCollapsedTopics(new Set());
  };

  const collapseAll = () => {
    setCollapsedTopics(new Set(filteredSubjects.flatMap((s) => s.topics.map((tp) => tp.id))));
  };

  const handleRebuild = () => {
    rebuildHighYieldIndex();
    setSyncNotice('Synchronized all notes');
    window.setTimeout(() => setSyncNotice(null), 2200);
  };

  const restoreHiddenEntries = () => {
    Object.entries(highYieldOverrides.entryEdits).forEach(([id, edit]) => {
      if (edit.hidden) {
        updateHighYieldEntryOverride(id, { hidden: false });
      }
    });
  };

  const renderFormattedBulletText = (node: HighYieldBulletNode) => {
    if (!node.matchedTerm) {
      return <span>{node.text}</span>;
    }
    const idx = node.text.toLowerCase().indexOf(node.matchedTerm.toLowerCase());
    if (idx === -1) return <span>{node.text}</span>;

    const before = node.text.slice(0, idx);
    const hit = node.text.slice(idx, idx + node.matchedTerm.length);
    const after = node.text.slice(idx + node.matchedTerm.length);

    return (
      <span>
        {before}
        <span
          style={{
            backgroundColor: node.highlightColor || undefined,
            color: node.textColor || (node.highlightColor ? '#17191E' : undefined),
          }}
          className={node.highlightColor ? 'px-1 py-0.5 rounded-xs font-medium' : 'font-semibold'}
        >
          {hit}
        </span>
        {after}
      </span>
    );
  };

  const renderBulletItem = (node: HighYieldBulletNode, subtopicTitle: string, depth = 0) => {
    const isEditing = editingBullet?.id === node.id;
    const isParentGroup = node.id.includes('::parent') || node.id.includes('::group-');
    const indicatorColor = node.highlightColor || node.textColor || '#EAB308';

    return (
      <li key={node.id} className={depth === 0 ? 'space-y-1.5' : 'space-y-1'}>
        {isEditing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingBullet.text.trim()) return;
              updateHighYieldEntryOverride(node.id, {
                customText: editingBullet.text.trim(),
                sourceTextSnapshot: node.rawText,
                customSubtopic: editingBullet.subtopic.trim() || undefined,
              });
              setEditingBullet(null);
            }}
            className="p-3 rounded-lg border border-blue-300 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 space-y-2 text-xs"
          >
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-medium text-neutral-500 shrink-0">
                Subtopic:
              </label>
              <input
                type="text"
                value={editingBullet.subtopic}
                onChange={(e) =>
                  setEditingBullet({ ...editingBullet, subtopic: e.target.value })
                }
                className="flex-1 px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-blue-500"
              />
            </div>
            <textarea
              rows={2}
              autoFocus
              value={editingBullet.text}
              onChange={(e) =>
                setEditingBullet({ ...editingBullet, text: e.target.value })
              }
              className="w-full p-2 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-blue-500 text-xs leading-relaxed"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-neutral-400">
                Edits here do not modify your original note.
              </span>
              <div className="flex items-center gap-1.5">
                {node.isEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      resetHighYieldEntryOverride(node.id);
                      setEditingBullet(null);
                    }}
                    className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingBullet(null)}
                  className="px-2.5 py-1 rounded border border-neutral-200 dark:border-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-blue-600 text-white font-medium hover:bg-blue-700 flex items-center gap-1"
                >
                  <Check className="w-3 h-3" /> Save
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="group flex items-start gap-2.5 py-1 px-2 -mx-2 rounded-lg hover:bg-neutral-100/70 dark:hover:bg-neutral-800/40 transition-colors">
            <span
              aria-hidden="true"
              style={{ backgroundColor: indicatorColor }}
              className="mt-2 w-1.5 h-1.5 rounded-full shrink-0 border border-black/10 dark:border-white/20"
            />
            <div className="flex-1 min-w-0 text-[13.5px] leading-relaxed text-neutral-800 dark:text-neutral-200">
              <button
                type="button"
                onClick={() =>
                  jumpToHighYieldSource({
                    noteId: node.sourceNoteId,
                    blockId: node.sourceBlockId,
                    snippet: node.rawText,
                    charOffset: node.charOffset,
                  })
                }
                className={`text-left hover:text-blue-700 dark:hover:text-blue-300 transition-colors ${
                  depth === 0 && node.children.length > 0 ? 'font-semibold' : ''
                }`}
                title={`${t.jumpToSource}: ${node.sourceNoteTitle}`}
              >
                {renderFormattedBulletText(node)}
              </button>

              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                <button
                  type="button"
                  onClick={() =>
                    jumpToHighYieldSource({
                      noteId: node.sourceNoteId,
                      blockId: node.sourceBlockId,
                      snippet: node.rawText,
                      charOffset: node.charOffset,
                    })
                  }
                  className="hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1"
                >
                  <span>{node.sourceNoteIcon}</span>
                  <span>{node.sourceNoteTitle}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
                {node.isEdited && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Edited summary</span>
                  </>
                )}
                {node.sourceUpdated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-600 dark:text-amber-400">
                      Source updated
                    </span>
                  </>
                )}
              </div>
            </div>

            {!isParentGroup && (
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const srcNote = notes.find((n) => n.id === node.sourceNoteId);
                    if (!srcNote) return;
                    const context = buildContextFromNoteAndBullet({
                      note: srcNote,
                      bulletText: node.text,
                      subtopicTitle,
                      folders,
                      allNotes: notes,
                      highYieldCacheByNote,
                      sourceBlockId: node.sourceBlockId,
                    });
                    openFlashcardGenerator({ mode: 'text', context });
                  }}
                  title={t.generateFlashcard}
                  className="p-1 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-neutral-500 hover:text-emerald-600"
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    jumpToHighYieldSource({
                      noteId: node.sourceNoteId,
                      blockId: node.sourceBlockId,
                      snippet: node.rawText,
                      charOffset: node.charOffset,
                    })
                  }
                  title={t.jumpToSource}
                  className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500 hover:text-blue-600"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditingBullet({
                      id: node.id,
                      text: node.text,
                      subtopic: subtopicTitle,
                      sourceText: node.rawText,
                    })
                  }
                  title="Edit summary text or subtopic"
                  className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateHighYieldEntryOverride(node.id, { hidden: true })
                  }
                  title="Hide from High-Yield view"
                  className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500 hover:text-red-600"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {node.children.length > 0 && (
          <ul className="pl-5 ml-1 border-l border-neutral-200 dark:border-neutral-800 space-y-1">
            {node.children.map((child) => renderBulletItem(child, subtopicTitle, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFBFC] dark:bg-[#14161A]">
      <div className="max-w-5xl mx-auto p-6 lg:p-10 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
                High-Yield Notes
              </h1>
            </div>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Automatically synchronized across all notebooks whenever you apply text highlights or text colors. Click any point to jump directly to its source.
            </p>
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums pt-0.5">
              <span>{totalEntries} collected points</span>
              <span aria-hidden="true">·</span>
              <span>{subjects.length} subjects</span>
              {hiddenCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={restoreHiddenEntries}
                    className="text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Restore {hiddenCount} hidden
                  </button>
                </>
              )}
              {syncNotice && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    {syncNotice}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={expandAll}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-1.5 whitespace-nowrap"
            >
              <ChevronsUpDown className="w-3.5 h-3.5" /> {t.expandAll}
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-1.5 whitespace-nowrap"
            >
              <ChevronsDownUp className="w-3.5 h-3.5" /> {t.collapseAll}
            </button>
            <button
              type="button"
              onClick={handleRebuild}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t.rebuildHighYield}
            </button>
          </div>
        </div>

        {/* Subject Filter Tabs & Search Controls */}
        <div className="space-y-3">
          {subjects.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedSubject('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  selectedSubject === 'ALL'
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                    : 'bg-white dark:bg-[#1B1E24] border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                All Subjects ({totalEntries})
              </button>
              {subjects.map((subj) => {
                const active = selectedSubject.toLowerCase() === subj.name.toLowerCase();
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => setSelectedSubject(subj.name)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 tabular-nums ${
                      active
                        ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                        : 'bg-white dark:bg-[#1B1E24] border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span>{subj.icon}</span>
                    <span>{subj.name}</span>
                    <span className="opacity-70">{subj.entryCount}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24]">
              <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search high-yield points, topics, or source notes..."
                className="flex-1 bg-transparent text-xs outline-none text-neutral-900 dark:text-neutral-100"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-neutral-400 hover:text-neutral-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-neutral-200/70 dark:bg-neutral-800">
              <button
                type="button"
                onClick={() => setMarkFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  markFilter === 'all'
                    ? 'bg-white dark:bg-[#1B1E24] text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300'
                }`}
              >
                All Marks
              </button>
              <button
                type="button"
                onClick={() => setMarkFilter('highlight')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap ${
                  markFilter === 'highlight'
                    ? 'bg-white dark:bg-[#1B1E24] text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300'
                }`}
              >
                <Highlighter className="w-3 h-3 text-amber-500" /> Highlights
              </button>
              <button
                type="button"
                onClick={() => setMarkFilter('color')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap ${
                  markFilter === 'color'
                    ? 'bg-white dark:bg-[#1B1E24] text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300'
                }`}
              >
                <Palette className="w-3 h-3 text-blue-500" /> Text Colors
              </button>
            </div>
          </div>
        </div>

        {/* Hierarchical Study Outline */}
        {filteredSubjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white/50 dark:bg-[#1B1E24]/50 py-16 px-6 text-center space-y-2.5">
            <Sparkles className="w-8 h-8 text-amber-400 mx-auto" />
            <div className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              {totalEntries === 0
                ? 'No highlighted or color-marked notes yet'
                : 'No high-yield points match your current filter'}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
              {totalEntries === 0
                ? 'Highlight important text (Alt+1–6) or apply text colors (Alt+W–Y) inside any note. Your key points will appear here automatically organized by subject and topic.'
                : 'Try clearing the search box or switching to All Subjects / All Marks.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredSubjects.map((subj) => {
              const isSubjectCollapsed = collapsedSubjects.has(subj.id);
              return (
                <section
                  key={subj.id}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] overflow-hidden"
                >
                  {/* Subject Header */}
                  <button
                    type="button"
                    onClick={() => toggleSubject(subj.id)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-3 bg-neutral-50/70 dark:bg-[#191C22] border-b border-neutral-200 dark:border-neutral-800 text-left hover:bg-neutral-100/70 dark:hover:bg-neutral-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isSubjectCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-neutral-400 shrink-0" />
                      )}
                      <span className="text-lg shrink-0">{subj.icon}</span>
                      <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100 truncate">
                        {subj.name}
                      </h2>
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                      {subj.topics.length} {subj.topics.length === 1 ? 'topic' : 'topics'} · {subj.entryCount}{' '}
                      {subj.entryCount === 1 ? 'point' : 'points'}
                    </div>
                  </button>

                  {!isSubjectCollapsed && (
                    <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800">
                      {subj.topics.map((topic) => {
                        const isTopicCollapsed = collapsedTopics.has(topic.id);
                        const primaryNoteId = topic.sourceNoteIds[0];
                        const primaryNote = notes.find((n) => n.id === primaryNoteId);

                        return (
                          <div key={topic.id} className="px-5 py-4 space-y-3">
                            {/* Topic Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => toggleTopic(topic.id)}
                                className="flex items-center gap-2 text-left min-w-0 group"
                              >
                                {isTopicCollapsed ? (
                                  <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                )}
                                <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                  {topic.title}
                                </span>
                                {topic.folderLabel && (
                                  <span className="text-xs text-neutral-400 font-normal">
                                    · {topic.folderLabel}
                                  </span>
                                )}
                              </button>

                              <div className="flex items-center gap-3 text-xs text-neutral-400 shrink-0">
                                <span className="tabular-nums">{topic.entryCount} pts</span>
                                {primaryNote && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAssigningTopic({
                                        noteId: primaryNote.id,
                                        noteTitle: primaryNote.title,
                                        subjectName: subj.name,
                                        topicName: topic.title,
                                      })
                                    }
                                    title={t.assignTopic}
                                    className="hover:text-neutral-700 dark:hover:text-neutral-200 flex items-center gap-1"
                                  >
                                    <FolderCog className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Organize</span>
                                  </button>
                                )}
                                {primaryNote && (
                                  <button
                                    type="button"
                                    onClick={() => openNote(primaryNote.id)}
                                    className="hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1"
                                  >
                                    <span>Open note</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Subtopics & Consolidated Bullets */}
                            {!isTopicCollapsed && (
                              <div className="pl-5 space-y-4">
                                {topic.subtopics.map((sub) => (
                                  <div key={sub.id} className="space-y-1.5">
                                    <h4 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 border-b border-neutral-100 dark:border-neutral-800/80 pb-1">
                                      {sub.title}
                                    </h4>
                                    <ul className="space-y-1">
                                      {sub.bullets.map((bullet) =>
                                        renderBulletItem(bullet, sub.title, 0)
                                      )}
                                    </ul>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Manual Subject / Topic Assignment Modal (Independent from original note) */}
      {assigningTopic && (
        <div
          onClick={() => setAssigningTopic(null)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              assignHighYieldNoteTopic(assigningTopic.noteId, {
                subjectName: assigningTopic.subjectName.trim(),
                topicName: assigningTopic.topicName.trim(),
              });
              setAssigningTopic(null);
            }}
            className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {t.assignTopic}
              </h3>
              <button
                type="button"
                onClick={() => setAssigningTopic(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Source note: <span className="font-medium text-neutral-700 dark:text-neutral-200">{assigningTopic.noteTitle}</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Subject (e.g., Cardiology, Neurology, Pharmacology)
                </label>
                <input
                  type="text"
                  value={assigningTopic.subjectName}
                  onChange={(e) =>
                    setAssigningTopic({ ...assigningTopic, subjectName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Topic Name (e.g., Atrial Fibrillation, Heart Failure)
                </label>
                <input
                  type="text"
                  value={assigningTopic.topicName}
                  onChange={(e) =>
                    setAssigningTopic({ ...assigningTopic, topicName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  assignHighYieldNoteTopic(assigningTopic.noteId, {
                    subjectName: '',
                    topicName: '',
                  });
                  setAssigningTopic(null);
                }}
                className="text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 underline"
              >
                Reset to automatic folder/title
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAssigningTopic(null)}
                  className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
                >
                  {t.save}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
