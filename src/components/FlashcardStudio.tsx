import {
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { exportFlashcardsToAnkiCSV } from '../utils/exportImport';

export const FlashcardStudio: React.FC = () => {
  const { flashcards, settings, addFlashcard, updateFlashcard, deleteFlashcard, openNote } = useAppStore();
  const t = useTranslations(settings.language);
  const [mode, setMode] = useState<'manage' | 'study'>('manage');
  const [filterTag, setFilterTag] = useState<string>('ALL');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  // Study mode state
  const [studyIndex, setStudyIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const c of flashcards) c.tags.forEach((t) => s.add(t));
    return Array.from(s).sort();
  }, [flashcards]);

  const filtered = useMemo(() => {
    if (filterTag === 'ALL') return flashcards;
    return flashcards.filter((c) => c.tags.includes(filterTag));
  }, [flashcards, filterTag]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    addFlashcard({
      front: front.trim(),
      back: back.trim(),
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      noteId: null,
      noteTitle: 'Standalone Card',
    });
    setFront('');
    setBack('');
    setTagsInput('');
  };

  const currentStudyCard = filtered[studyIndex % Math.max(1, filtered.length)];

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 max-w-5xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {t.flashcardStudio}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {flashcards.length} {t.flashcardsCount}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800">
            <button
              type="button"
              onClick={() => setMode('manage')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                mode === 'manage'
                  ? 'bg-white dark:bg-[#1E2128] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {t.manageDeck}
            </button>
            <button
              type="button"
              onClick={() => {
                setStudyIndex(0);
                setFlipped(false);
                setMode('study');
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                mode === 'study'
                  ? 'bg-white dark:bg-[#1E2128] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {t.studySession}
            </button>
          </div>
          <button
            type="button"
            onClick={() => exportFlashcardsToAnkiCSV(filtered)}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> {t.exportAnki}
          </button>
        </div>
      </div>

      {/* Tag Filter */}
      {allTags.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFilterTag('ALL')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
              filterTag === 'ALL'
                ? 'bg-blue-600 text-white'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
            }`}
          >
            All ({flashcards.length})
          </button>
          {allTags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterTag(t)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                filterTag === t
                  ? 'bg-blue-600 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {mode === 'study' ? (
        <div className="py-6 flex flex-col items-center">
          {filtered.length === 0 ? (
            <div className="text-sm text-neutral-500 py-12">No flashcards in this filter.</div>
          ) : (
            <div className="w-full max-w-2xl space-y-5">
              <div className="flex items-center justify-between text-xs text-neutral-500 tabular-nums">
                <span>
                  Card {(studyIndex % filtered.length) + 1} of {filtered.length}
                </span>
                {currentStudyCard.noteId && (
                  <button
                    type="button"
                    onClick={() => openNote(currentStudyCard.noteId!)}
                    className="text-blue-600 hover:underline flex items-center gap-1"
                  >
                    {currentStudyCard.noteTitle} <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div
                onClick={() => setFlipped((f) => !f)}
                className="min-h-[260px] rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] p-8 flex flex-col items-center justify-center text-center cursor-pointer shadow-sm hover:border-blue-400 transition-colors"
              >
                <div className="text-[11px] font-semibold text-neutral-400 mb-3">
                  {flipped ? t.answerBack : t.questionFront}
                </div>
                <div className="text-lg font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed whitespace-pre-wrap">
                  {flipped ? currentStudyCard.back : currentStudyCard.front}
                </div>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setStudyIndex((i) => i + 1);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {t.again}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateFlashcard(currentStudyCard.id, {
                      lastReviewedAt: Date.now(),
                      repetitions: currentStudyCard.repetitions + 1,
                    });
                    setFlipped(false);
                    setStudyIndex((i) => i + 1);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" /> {t.goodNext} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Create Form */}
          <form
            onSubmit={handleCreate}
            className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              <Layers className="w-4 h-4 text-blue-600" /> {t.newFlashcard}
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">{t.questionFront}</label>
              <textarea
                rows={3}
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder="e.g., Mechanism of action of Amiodarone?"
                className="w-full text-xs p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">{t.answerBack}</label>
              <textarea
                rows={3}
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder="Class III K+ channel blocker..."
                className="w-full text-xs p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">{t.tags}</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Cardiology, Pharmacology"
                className="w-full text-xs px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> {t.addFlashcard}
            </button>
          </form>

          {/* Cards List */}
          <div className="lg:col-span-2 space-y-3">
            {filtered.map((card) => (
              <div
                key={card.id}
                className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {card.front}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteFlashcard(card.id)}
                    className="p-1 rounded text-neutral-400 hover:text-red-500 shrink-0"
                    title="Delete card"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {card.back}
                </div>
                <div className="pt-1 flex items-center justify-between text-[11px] text-neutral-500">
                  <div className="flex items-center gap-2">
                    {card.tags.length > 0 && <span>{card.tags.join(' · ')}</span>}
                    {card.repetitions > 0 && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">Reviewed {card.repetitions}×</span>
                      </>
                    )}
                  </div>
                  {card.noteId && (
                    <button
                      type="button"
                      onClick={() => openNote(card.noteId!)}
                      className="text-blue-600 hover:underline flex items-center gap-1"
                    >
                      Source: {card.noteTitle} <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
