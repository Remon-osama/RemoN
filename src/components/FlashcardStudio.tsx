import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Crop,
  Download,
  Edit3,
  ExternalLink,
  Flame,
  Folder,
  FolderInput,
  GraduationCap,
  Layers,
  Maximize2,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type {
  CropRect,
  Flashcard,
  FlashcardRating,
  FloatingImage,
  ImageAnnotation,
} from '../types/remonote';
import { exportFlashcardsToAnkiCSV } from '../utils/exportImport';
import { resolveNoteHierarchy } from '../utils/noteContextExtractor';
import {
  countReviewedToday,
  isCardDue,
  normalizeFlashcard,
  previewNextIntervals,
  sortStudyQueue,
} from '../utils/spacedRepetition';
import { ImageAnnotatorModal } from './ImageAnnotatorModal';

type HierarchyFilter =
  | { level: 'all' }
  | { level: 'notebook'; notebookKey: string; notebookName: string }
  | { level: 'subject'; notebookKey: string; subjectKey: string; subjectName: string }
  | { level: 'note'; noteId: string; noteTitle: string; subjectName: string; notebookName: string };

interface NoteNodeGroup {
  noteId: string;
  noteTitle: string;
  cards: Flashcard[];
  dueCount: number;
}

interface SubjectNodeGroup {
  subjectKey: string;
  subjectName: string;
  cards: Flashcard[];
  dueCount: number;
  notes: NoteNodeGroup[];
}

interface NotebookNodeGroup {
  notebookKey: string;
  notebookName: string;
  cards: Flashcard[];
  dueCount: number;
  subjects: SubjectNodeGroup[];
}

const CardImagePreview: React.FC<{
  src: string;
  cropRect?: CropRect;
  annotations?: ImageAnnotation[];
  caption?: string;
  onZoom?: () => void;
}> = ({ src, cropRect, annotations, caption, onZoom }) => {
  const clipPath = cropRect
    ? `inset(${cropRect.y}% ${Math.max(0, 100 - cropRect.x - cropRect.w)}% ${Math.max(
        0,
        100 - cropRect.y - cropRect.h
      )}% ${cropRect.x}%)`
    : undefined;

  return (
    <div
      onClick={(e) => {
        if (onZoom) {
          e.stopPropagation();
          onZoom();
        }
      }}
      className={`relative rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 overflow-hidden mx-auto max-w-md ${
        onZoom ? 'cursor-zoom-in group' : ''
      }`}
    >
      <div className="relative max-h-56 flex items-center justify-center">
        <img
          src={src}
          alt={caption || 'Medical diagram'}
          style={clipPath ? { clipPath } : undefined}
          className="max-h-56 w-auto max-w-full object-contain select-none"
        />
        {annotations && annotations.length > 0 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {annotations.map((ann) => {
              if (
                ann.type === 'arrow' &&
                ann.x1 !== undefined &&
                ann.y1 !== undefined &&
                ann.x2 !== undefined &&
                ann.y2 !== undefined
              ) {
                return (
                  <line
                    key={ann.id}
                    x1={ann.x1}
                    y1={ann.y1}
                    x2={ann.x2}
                    y2={ann.y2}
                    stroke={ann.color}
                    strokeWidth={ann.strokeWidth * 0.55}
                  />
                );
              }
              if (
                ann.type === 'circle' &&
                ann.x1 !== undefined &&
                ann.y1 !== undefined &&
                ann.x2 !== undefined &&
                ann.y2 !== undefined
              ) {
                return (
                  <ellipse
                    key={ann.id}
                    cx={(ann.x1 + ann.x2) / 2}
                    cy={(ann.y1 + ann.y2) / 2}
                    rx={Math.abs(ann.x2 - ann.x1) / 2}
                    ry={Math.abs(ann.y2 - ann.y1) / 2}
                    fill="none"
                    stroke={ann.color}
                    strokeWidth={ann.strokeWidth * 0.55}
                  />
                );
              }
              if (
                ann.type === 'rect' &&
                ann.x1 !== undefined &&
                ann.y1 !== undefined &&
                ann.x2 !== undefined &&
                ann.y2 !== undefined
              ) {
                return (
                  <rect
                    key={ann.id}
                    x={Math.min(ann.x1, ann.x2)}
                    y={Math.min(ann.y1, ann.y2)}
                    width={Math.abs(ann.x2 - ann.x1)}
                    height={Math.abs(ann.y2 - ann.y1)}
                    fill="none"
                    stroke={ann.color}
                    strokeWidth={ann.strokeWidth * 0.55}
                  />
                );
              }
              if (ann.type === 'freehand' && ann.points && ann.points.length > 1) {
                const d = ann.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                return (
                  <path
                    key={ann.id}
                    d={d}
                    fill="none"
                    stroke={ann.color}
                    strokeWidth={ann.strokeWidth * 0.55}
                    strokeLinecap="round"
                  />
                );
              }
              if (ann.type === 'text' && ann.x1 !== undefined && ann.y1 !== undefined && ann.text) {
                return (
                  <text key={ann.id} x={ann.x1} y={ann.y1} fill={ann.color} fontSize="4.8" fontWeight="700">
                    {ann.text}
                  </text>
                );
              }
              return null;
            })}
          </svg>
        )}
        {onZoom && (
          <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/70 text-white text-[10px] flex items-center gap-1">
            <Maximize2 className="w-3 h-3" /> Zoom
          </span>
        )}
      </div>
      {caption && (
        <div className="px-3 py-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 border-t border-neutral-100 dark:border-neutral-800 text-center">
          {caption}
        </div>
      )}
    </div>
  );
};

export const FlashcardStudio: React.FC = () => {
  const {
    flashcards,
    notes,
    folders,
    settings,
    addFlashcard,
    updateFlashcard,
    deleteFlashcard,
    reviewFlashcard,
    duplicateFlashcard,
    moveFlashcardCollection,
    openNote,
    openFlashcardGenerator,
    activeNoteId,
  } = useAppStore();

  const t = useTranslations(settings.language);

  const [mode, setMode] = useState<'browse' | 'study'>('browse');
  const [hierarchyFilter, setHierarchyFilter] = useState<HierarchyFilter>({ level: 'all' });
  const [quickFilter, setQuickFilter] = useState<'all' | 'due' | 'important' | 'difficult'>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'new' | 'learning' | 'review' | 'mastered'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedNotebooks, setExpandedNotebooks] = useState<Set<string>>(new Set());
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());

  // Study Queue State
  const [studyQueueIds, setStudyQueueIds] = useState<string[]>([]);
  const [studyScopeTitle, setStudyScopeTitle] = useState<string>('Study Session');
  const [studyIndex, setStudyIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [lightboxCard, setLightboxCard] = useState<Flashcard | null>(null);

  // Create / Edit Modal
  const [editorModal, setEditorModal] = useState<{
    editingId: string | null;
    front: string;
    back: string;
    clinicalVignette: string;
    explanation: string;
    notebookId: string | null;
    notebookName: string;
    subjectId: string | null;
    subjectName: string;
    topic: string;
    tagsInput: string;
    noteId: string | null;
    noteTitle: string;
    noteBasis: NonNullable<Flashcard['noteBasis']>;
    imageDataUrl: string;
    imageSide: 'front' | 'back' | 'both';
    imageCaption: string;
    imageAnnotations: ImageAnnotation[];
    imageCropRect?: CropRect;
    isImportant: boolean;
    isDifficult: boolean;
  } | null>(null);
  const [annotatingModalImage, setAnnotatingModalImage] = useState(false);
  const modalFileRef = useRef<HTMLInputElement>(null);

  // Move Collection Modal
  const [movingCard, setMovingCard] = useState<{
    card: Flashcard;
    notebookName: string;
    subjectName: string;
    topic: string;
    preserveOrigin: boolean;
  } | null>(null);

  const normalizedCards = useMemo(
    () => flashcards.map((c) => normalizeFlashcard(c, notes, folders)),
    [flashcards, notes, folders]
  );

  // Build strict Notebook -> Subject -> Note hierarchy tree
  const hierarchyTree: NotebookNodeGroup[] = useMemo(() => {
    const nbMap = new Map<string, NotebookNodeGroup>();
    const now = Date.now();

    for (const card of normalizedCards) {
      const nbName = card.notebookName || 'Personal Notebook';
      const nbKey = card.notebookId || `nb:${nbName.toLowerCase()}`;
      const subjName = card.subjectName || 'General Medicine';
      const subjKey = `${nbKey}::${card.subjectId || subjName.toLowerCase()}`;
      const nId = card.sourceNoteId || card.noteId || `standalone:${(card.topic || 'general').toLowerCase()}`;
      const nTitle = card.sourceNoteTitle || card.noteTitle || card.topic || 'Standalone Cards';

      let nb = nbMap.get(nbKey);
      if (!nb) {
        nb = { notebookKey: nbKey, notebookName: nbName, cards: [], dueCount: 0, subjects: [] };
        nbMap.set(nbKey, nb);
      }
      nb.cards.push(card);
      const due = isCardDue(card, now);
      if (due) nb.dueCount += 1;

      let subj = nb.subjects.find((s) => s.subjectKey === subjKey);
      if (!subj) {
        subj = { subjectKey: subjKey, subjectName: subjName, cards: [], dueCount: 0, notes: [] };
        nb.subjects.push(subj);
      }
      subj.cards.push(card);
      if (due) subj.dueCount += 1;

      let noteGrp = subj.notes.find((n) => n.noteId === nId);
      if (!noteGrp) {
        noteGrp = { noteId: nId, noteTitle: nTitle, cards: [], dueCount: 0 };
        subj.notes.push(noteGrp);
      }
      noteGrp.cards.push(card);
      if (due) noteGrp.dueCount += 1;
    }

    const list = Array.from(nbMap.values()).sort((a, b) =>
      a.notebookName.localeCompare(b.notebookName)
    );
    list.forEach((nb) => {
      nb.subjects.sort((a, b) => a.subjectName.localeCompare(b.subjectName));
      nb.subjects.forEach((s) => s.notes.sort((a, b) => a.noteTitle.localeCompare(b.noteTitle)));
    });
    return list;
  }, [normalizedCards]);

  // Expand top notebooks & subjects automatically on initial load
  useEffect(() => {
    if (hierarchyTree.length > 0 && expandedNotebooks.size === 0) {
      setExpandedNotebooks(new Set(hierarchyTree.map((n) => n.notebookKey)));
      setExpandedSubjects(
        new Set(hierarchyTree.flatMap((n) => n.subjects.map((s) => s.subjectKey)))
      );
    }
  }, [hierarchyTree.length]);

  const stats = useMemo(() => {
    const now = Date.now();
    const reviewedToday = countReviewedToday(normalizedCards, now);
    const goal = Math.max(5, settings.dailyFlashcardGoal || 20);
    let due = 0;
    let fresh = 0;
    let learning = 0;
    let mastered = 0;
    let difficult = 0;

    for (const c of normalizedCards) {
      if (isCardDue(c, now)) due += 1;
      if (c.status === 'new' || c.repetitions === 0) fresh += 1;
      else if (c.status === 'mastered') mastered += 1;
      else learning += 1;
      if (c.isDifficult) difficult += 1;
    }
    return {
      total: normalizedCards.length,
      due,
      fresh,
      learning,
      mastered,
      difficult,
      reviewedToday,
      goal,
      goalPct: Math.min(100, Math.round((reviewedToday / goal) * 100)),
    };
  }, [normalizedCards, settings.dailyFlashcardGoal]);

  const filteredCards = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return normalizedCards.filter((c) => {
      if (hierarchyFilter.level === 'notebook') {
        const key = c.notebookId || `nb:${(c.notebookName || 'Personal Notebook').toLowerCase()}`;
        if (key !== hierarchyFilter.notebookKey) return false;
      } else if (hierarchyFilter.level === 'subject') {
        const nbKey = c.notebookId || `nb:${(c.notebookName || 'Personal Notebook').toLowerCase()}`;
        const sKey = `${nbKey}::${c.subjectId || (c.subjectName || 'General Medicine').toLowerCase()}`;
        if (sKey !== hierarchyFilter.subjectKey) return false;
      } else if (hierarchyFilter.level === 'note') {
        const nId = c.sourceNoteId || c.noteId || `standalone:${(c.topic || 'general').toLowerCase()}`;
        if (nId !== hierarchyFilter.noteId) return false;
      }

      if (quickFilter === 'due' && !isCardDue(c, now)) return false;
      if (quickFilter === 'important' && !c.isImportant) return false;
      if (quickFilter === 'difficult' && !c.isDifficult) return false;

      if (statusFilter !== 'all' && c.status !== statusFilter) return false;

      if (q) {
        const hay = `${c.front} ${c.back} ${c.clinicalVignette || ''} ${c.explanation || ''} ${c.topic || ''} ${c.subjectName || ''} ${c.sourceNoteTitle || ''} ${c.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [normalizedCards, hierarchyFilter, quickFilter, statusFilter, searchQuery]);

  const startStudySession = (cardsToStudy: Flashcard[], title: string, dueFirstOnly = false) => {
    const now = Date.now();
    const base = dueFirstOnly ? cardsToStudy.filter((c) => isCardDue(c, now)) : cardsToStudy;
    const finalPool = base.length > 0 ? base : cardsToStudy;
    if (finalPool.length === 0) return;

    const sorted = sortStudyQueue(finalPool, now);
    setStudyQueueIds(sorted.map((c) => c.id));
    setStudyScopeTitle(title);
    setStudyIndex(0);
    setFlipped(false);
    setSessionReviewed(0);
    setMode('study');
  };

  const currentStudyQueue = useMemo(() => {
    const map = new Map(normalizedCards.map((c) => [c.id, c]));
    return studyQueueIds.map((id) => map.get(id)).filter(Boolean) as Flashcard[];
  }, [studyQueueIds, normalizedCards]);

  const activeStudyCard = currentStudyQueue[studyIndex] || null;

  const handleRateStudyCard = (rating: FlashcardRating) => {
    if (!activeStudyCard) return;
    reviewFlashcard(activeStudyCard.id, rating);
    setSessionReviewed((r) => r + 1);
    setFlipped(false);
    if (studyIndex + 1 < currentStudyQueue.length) {
      setStudyIndex((i) => i + 1);
    } else {
      setStudyIndex(currentStudyQueue.length);
    }
  };

  // Keyboard shortcuts during study review (Space = flip, 1-4 = rating)
  useEffect(() => {
    if (mode !== 'study' || !activeStudyCard || editorModal || movingCard || lightboxCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped) {
        if (e.key === '1') handleRateStudyCard('again');
        else if (e.key === '2') handleRateStudyCard('hard');
        else if (e.key === '3') handleRateStudyCard('good');
        else if (e.key === '4') handleRateStudyCard('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, activeStudyCard, flipped, editorModal, movingCard, lightboxCard]);

  const openCreateModal = () => {
    const refNote =
      (hierarchyFilter.level === 'note'
        ? notes.find((n) => n.id === hierarchyFilter.noteId)
        : activeNoteId
          ? notes.find((n) => n.id === activeNoteId)
          : null) || null;
    const hierarchy = refNote ? resolveNoteHierarchy(refNote, folders) : null;

    setEditorModal({
      editingId: null,
      front: '',
      back: '',
      clinicalVignette: '',
      explanation: '',
      notebookId: hierarchy?.notebookId ?? null,
      notebookName:
        hierarchyFilter.level === 'notebook'
          ? hierarchyFilter.notebookName
          : hierarchy?.notebookName || 'Personal Notebook',
      subjectId: hierarchy?.subjectId ?? null,
      subjectName:
        hierarchyFilter.level === 'subject'
          ? hierarchyFilter.subjectName
          : hierarchy?.subjectName || 'General Medicine',
      topic: hierarchy?.topicName || '',
      tagsInput: '',
      noteId: refNote?.id ?? null,
      noteTitle: refNote?.title || 'Standalone Card',
      noteBasis: 'from-notes',
      imageDataUrl: '',
      imageSide: 'front',
      imageCaption: '',
      imageAnnotations: [],
      isImportant: false,
      isDifficult: false,
    });
  };

  const openEditModal = (card: Flashcard) => {
    setEditorModal({
      editingId: card.id,
      front: card.front,
      back: card.back,
      clinicalVignette: card.clinicalVignette || '',
      explanation: card.explanation || '',
      notebookId: card.notebookId ?? null,
      notebookName: card.notebookName || 'Personal Notebook',
      subjectId: card.subjectId ?? null,
      subjectName: card.subjectName || 'General Medicine',
      topic: card.topic || '',
      tagsInput: card.tags.join(', '),
      noteId: card.sourceNoteId ?? card.noteId ?? null,
      noteTitle: card.sourceNoteTitle || card.noteTitle || 'Standalone Card',
      noteBasis: card.noteBasis || 'from-notes',
      imageDataUrl: card.imageDataUrl || '',
      imageSide: card.imageSide || 'front',
      imageCaption: card.imageCaption || '',
      imageAnnotations: card.imageAnnotations ? structuredClone(card.imageAnnotations) : [],
      imageCropRect: card.imageCropRect ? { ...card.imageCropRect } : undefined,
      isImportant: Boolean(card.isImportant),
      isDifficult: Boolean(card.isDifficult),
    });
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorModal || !editorModal.front.trim() || !editorModal.back.trim()) return;
    const tags = editorModal.tagsInput
      .split(',')
      .map((tg) => tg.trim())
      .filter(Boolean);

    const payload: Partial<Flashcard> = {
      front: editorModal.front.trim(),
      back: editorModal.back.trim(),
      clinicalVignette: editorModal.clinicalVignette.trim() || undefined,
      explanation: editorModal.explanation.trim() || undefined,
      notebookId: editorModal.notebookId,
      notebookName: editorModal.notebookName.trim() || 'Personal Notebook',
      subjectId: editorModal.subjectId,
      subjectName: editorModal.subjectName.trim() || 'General Medicine',
      topic: editorModal.topic.trim() || 'Core Clinical Concepts',
      tags,
      noteId: editorModal.noteId,
      sourceNoteId: editorModal.noteId,
      noteTitle: editorModal.noteTitle || 'Standalone Card',
      sourceNoteTitle: editorModal.noteTitle || 'Standalone Card',
      noteBasis: editorModal.noteBasis,
      imageDataUrl: editorModal.imageDataUrl || undefined,
      imageSide: editorModal.imageSide,
      imageCaption: editorModal.imageCaption.trim() || undefined,
      imageAnnotations:
        editorModal.imageAnnotations.length > 0 ? editorModal.imageAnnotations : undefined,
      imageCropRect: editorModal.imageCropRect,
      isImportant: editorModal.isImportant,
      isDifficult: editorModal.isDifficult,
    };

    if (editorModal.editingId) {
      updateFlashcard(editorModal.editingId, payload);
    } else {
      addFlashcard(payload as any);
    }
    setEditorModal(null);
  };

  // Scope header actions for Review this Note / Subject / Notebook
  const activeScopeContext = useMemo(() => {
    if (hierarchyFilter.level === 'note') {
      const nb = hierarchyTree.find((n) =>
        n.subjects.some((s) => s.notes.some((nt) => nt.noteId === hierarchyFilter.noteId))
      );
      const subj = nb?.subjects.find((s) =>
        s.notes.some((nt) => nt.noteId === hierarchyFilter.noteId)
      );
      return {
        noteCards: filteredCards,
        noteTitle: hierarchyFilter.noteTitle,
        subjectCards: subj?.cards || filteredCards,
        subjectName: subj?.subjectName || hierarchyFilter.subjectName,
        notebookCards: nb?.cards || filteredCards,
        notebookName: nb?.notebookName || hierarchyFilter.notebookName,
      };
    }
    if (hierarchyFilter.level === 'subject') {
      const nb = hierarchyTree.find((n) => n.notebookKey === hierarchyFilter.notebookKey);
      return {
        noteCards: null,
        noteTitle: null,
        subjectCards: filteredCards,
        subjectName: hierarchyFilter.subjectName,
        notebookCards: nb?.cards || filteredCards,
        notebookName: nb?.notebookName || 'Notebook',
      };
    }
    if (hierarchyFilter.level === 'notebook') {
      return {
        noteCards: null,
        noteTitle: null,
        subjectCards: null,
        subjectName: null,
        notebookCards: filteredCards,
        notebookName: hierarchyFilter.notebookName,
      };
    }
    return null;
  }, [hierarchyFilter, hierarchyTree, filteredCards]);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#FAFBFC] dark:bg-[#14161A]">
      {/* Studio Top Bar */}
      <header className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#181A20] flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight text-neutral-900 dark:text-neutral-100 truncate">
              {t.flashcardStudio}
            </h1>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-2 tabular-nums">
              <span>{stats.total} cards</span>
              <span>·</span>
              <span className="text-amber-600 dark:text-amber-400 font-medium">
                {stats.due} due today
              </span>
              <span>·</span>
              <span>
                Daily Goal: {stats.reviewedToday}/{stats.goal}
              </span>
              <span className="w-20 h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden inline-block">
                <span
                  className="block h-full bg-emerald-500 transition-all"
                  style={{ width: `${stats.goalPct}%` }}
                />
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {mode === 'study' ? (
            <button
              type="button"
              onClick={() => setMode('browse')}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Decks
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                startStudySession(
                  filteredCards,
                  hierarchyFilter.level === 'all' ? 'Filtered Study Deck' : 'Scoped Study Deck',
                  true
                )
              }
              disabled={filteredCards.length === 0}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" /> Study Due ({filteredCards.filter((c) => isCardDue(c)).length || filteredCards.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => openFlashcardGenerator({ mode: 'empty-guide', context: null })}
            className="px-3 py-2 rounded-lg text-xs font-medium border border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/30 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/40 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" /> AI Generator
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-3 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> {t.newFlashcard}
          </button>

          <button
            type="button"
            onClick={() => exportFlashcardsToAnkiCSV(filteredCards)}
            className="px-3 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> {t.exportAnki}
          </button>
        </div>
      </header>

      {/* Main Content */}
      {mode === 'study' ? (
        <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center">
          {!activeStudyCard ? (
            <div className="max-w-lg w-full my-auto rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] p-8 text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <Check className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                Session Complete
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                You completed {sessionReviewed} reviews in <strong>{studyScopeTitle}</strong>. Daily goal progress: {stats.reviewedToday}/{stats.goal}.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStudyIndex(0);
                    setFlipped(false);
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Review Again
                </button>
                <button
                  type="button"
                  onClick={() => setMode('browse')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
                >
                  Return to Studio
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-3xl space-y-4">
              {/* Session Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {studyScopeTitle}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">
                    Card {studyIndex + 1} of {currentStudyQueue.length}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateFlashcard(activeStudyCard.id, {
                        isImportant: !activeStudyCard.isImportant,
                      })
                    }
                    className={`px-2 py-1 rounded-md border flex items-center gap-1 ${
                      activeStudyCard.isImportant
                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                        : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <Star className="w-3 h-3" /> Important
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateFlashcard(activeStudyCard.id, {
                        isDifficult: !activeStudyCard.isDifficult,
                      })
                    }
                    className={`px-2 py-1 rounded-md border flex items-center gap-1 ${
                      activeStudyCard.isDifficult
                        ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                        : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <Flame className="w-3 h-3" /> Difficult
                  </button>
                  {(activeStudyCard.sourceNoteId || activeStudyCard.noteId) && (
                    <button
                      type="button"
                      onClick={() =>
                        openNote((activeStudyCard.sourceNoteId || activeStudyCard.noteId)!)
                      }
                      className="px-2 py-1 rounded-md text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                    >
                      {activeStudyCard.sourceNoteTitle || activeStudyCard.noteTitle}{' '}
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* 3D Flip Card */}
              <div className="rn-flip-perspective">
                <div
                  onClick={() => setFlipped((f) => !f)}
                  className={`rn-flip-inner grid cursor-pointer ${flipped ? 'is-flipped' : ''}`}
                >
                  {/* FRONT FACE */}
                  <div className="rn-flip-face [grid-area:1/1] min-h-[340px] rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] p-7 shadow-sm flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between text-[11px] text-neutral-400">
                      <span className="font-medium">
                        {activeStudyCard.notebookName} · {activeStudyCard.subjectName} ·{' '}
                        {activeStudyCard.topic}
                      </span>
                      <span className="uppercase tracking-wider font-semibold">Front · Space to flip</span>
                    </div>

                    <div className="space-y-4 my-auto text-center">
                      {activeStudyCard.clinicalVignette && (
                        <div className="text-xs text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200/80 dark:border-neutral-800 rounded-xl p-3 text-left leading-relaxed">
                          <span className="font-semibold text-blue-600 dark:text-blue-400 mr-1.5">
                            Clinical Vignette:
                          </span>
                          {activeStudyCard.clinicalVignette}
                        </div>
                      )}

                      <div className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 leading-relaxed whitespace-pre-wrap">
                        {activeStudyCard.front}
                      </div>

                      {activeStudyCard.imageDataUrl &&
                        (activeStudyCard.imageSide === 'front' ||
                          activeStudyCard.imageSide === 'both' ||
                          !activeStudyCard.imageSide) && (
                          <CardImagePreview
                            src={activeStudyCard.imageDataUrl}
                            cropRect={activeStudyCard.imageCropRect}
                            annotations={activeStudyCard.imageAnnotations}
                            caption={activeStudyCard.imageCaption}
                            onZoom={() => setLightboxCard(activeStudyCard)}
                          />
                        )}
                    </div>

                    <div className="text-center text-[11px] text-neutral-400">
                      Click card or press Space to reveal answer
                    </div>
                  </div>

                  {/* BACK FACE */}
                  <div className="rn-flip-face rn-flip-face-back [grid-area:1/1] min-h-[340px] rounded-2xl border border-emerald-300/70 dark:border-emerald-800 bg-white dark:bg-[#1B1E24] p-7 shadow-sm flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between text-[11px] text-neutral-400">
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        Answer &amp; Clinical Reasoning
                      </span>
                      <span className="text-[11px]">
                        {activeStudyCard.noteBasis === 'additional-context'
                          ? 'Additional medical context'
                          : activeStudyCard.noteBasis === 'mixed'
                            ? 'Notes + supplemental medical context'
                            : 'Strictly from your notes'}
                      </span>
                    </div>

                    <div className="space-y-4 my-auto">
                      <div className="text-base sm:text-lg font-semibold text-neutral-900 dark:text-neutral-100 leading-relaxed whitespace-pre-wrap text-center">
                        {activeStudyCard.back}
                      </div>

                      {activeStudyCard.explanation && (
                        <div className="text-xs text-neutral-700 dark:text-neutral-300 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 rounded-xl p-3.5 leading-relaxed">
                          <div className="font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
                            Medical Explanation
                          </div>
                          {activeStudyCard.explanation}
                        </div>
                      )}

                      {activeStudyCard.imageDataUrl &&
                        (activeStudyCard.imageSide === 'back' ||
                          activeStudyCard.imageSide === 'both') && (
                          <CardImagePreview
                            src={activeStudyCard.imageDataUrl}
                            cropRect={activeStudyCard.imageCropRect}
                            annotations={activeStudyCard.imageAnnotations}
                            caption={activeStudyCard.imageCaption}
                            onZoom={() => setLightboxCard(activeStudyCard)}
                          />
                        )}
                    </div>

                    <div className="text-center text-[11px] text-neutral-400">
                      Rate recall below (Keys 1–4)
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation & FSRS Rating Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={studyIndex === 0}
                    onClick={() => {
                      setFlipped(false);
                      setStudyIndex((i) => Math.max(0, i - 1));
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 disabled:opacity-40 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Previous
                  </button>
                  <button
                    type="button"
                    disabled={studyIndex + 1 >= currentStudyQueue.length}
                    onClick={() => {
                      setFlipped(false);
                      setStudyIndex((i) => Math.min(currentStudyQueue.length - 1, i + 1));
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 disabled:opacity-40 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                  >
                    Skip <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {!flipped ? (
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    className="px-5 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
                  >
                    Show Answer
                  </button>
                ) : (
                  (() => {
                    const previews = previewNextIntervals(activeStudyCard);
                    return (
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleRateStudyCard('again')}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 flex flex-col items-center leading-tight min-w-[74px]"
                        >
                          <span>Again</span>
                          <span className="text-[10px] opacity-85 font-normal">
                            1 · {previews.again}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateStudyCard('hard')}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 flex flex-col items-center leading-tight min-w-[74px]"
                        >
                          <span>Hard</span>
                          <span className="text-[10px] opacity-85 font-normal">
                            2 · {previews.hard}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateStudyCard('good')}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 flex flex-col items-center leading-tight min-w-[74px]"
                        >
                          <span>Good</span>
                          <span className="text-[10px] opacity-85 font-normal">
                            3 · {previews.good}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateStudyCard('easy')}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 flex flex-col items-center leading-tight min-w-[74px]"
                        >
                          <span>Easy</span>
                          <span className="text-[10px] opacity-85 font-normal">
                            4 · {previews.easy}
                          </span>
                        </button>
                      </div>
                    );
                  })()
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* BROWSE & MANAGE MODE */
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Hierarchy Sidebar: Notebook -> Subject -> Note */}
          <aside className="w-72 shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17191E] overflow-y-auto p-3 space-y-3">
            <div className="px-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Notebooks · Subjects · Notes
              </span>
            </div>

            <button
              type="button"
              onClick={() => setHierarchyFilter({ level: 'all' })}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                hierarchyFilter.level === 'all'
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <span className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5" /> All Flashcards
              </span>
              <span className="text-[11px] tabular-nums opacity-80">{stats.total}</span>
            </button>

            <div className="space-y-1">
              {hierarchyTree.map((nb) => {
                const nbExpanded = expandedNotebooks.has(nb.notebookKey);
                const nbSelected =
                  hierarchyFilter.level === 'notebook' &&
                  hierarchyFilter.notebookKey === nb.notebookKey;

                return (
                  <div key={nb.notebookKey} className="space-y-0.5">
                    <div
                      className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                        nbSelected
                          ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                          : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                      onClick={() =>
                        setHierarchyFilter({
                          level: 'notebook',
                          notebookKey: nb.notebookKey,
                          notebookName: nb.notebookName,
                        })
                      }
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedNotebooks((prev) => {
                            const next = new Set(prev);
                            if (next.has(nb.notebookKey)) next.delete(nb.notebookKey);
                            else next.add(nb.notebookKey);
                            return next;
                          });
                        }}
                        className="p-0.5 text-neutral-400 hover:text-neutral-700"
                      >
                        {nbExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="flex-1 truncate">{nb.notebookName}</span>
                      <span className="text-[11px] text-neutral-400 tabular-nums">
                        {nb.dueCount > 0 ? `${nb.dueCount}/` : ''}
                        {nb.cards.length}
                      </span>
                    </div>

                    {nbExpanded && (
                      <div className="pl-4 space-y-0.5">
                        {nb.subjects.map((subj) => {
                          const sExpanded = expandedSubjects.has(subj.subjectKey);
                          const sSelected =
                            hierarchyFilter.level === 'subject' &&
                            hierarchyFilter.subjectKey === subj.subjectKey;

                          return (
                            <div key={subj.subjectKey} className="space-y-0.5">
                              <div
                                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs cursor-pointer transition-colors ${
                                  sSelected
                                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                }`}
                                onClick={() =>
                                  setHierarchyFilter({
                                    level: 'subject',
                                    notebookKey: nb.notebookKey,
                                    subjectKey: subj.subjectKey,
                                    subjectName: subj.subjectName,
                                  })
                                }
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedSubjects((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(subj.subjectKey)) next.delete(subj.subjectKey);
                                      else next.add(subj.subjectKey);
                                      return next;
                                    });
                                  }}
                                  className="p-0.5 text-neutral-400 hover:text-neutral-700"
                                >
                                  {sExpanded ? (
                                    <ChevronDown className="w-3 h-3" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3" />
                                  )}
                                </button>
                                <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                <span className="flex-1 truncate">{subj.subjectName}</span>
                                <span className="text-[11px] text-neutral-400 tabular-nums">
                                  {subj.cards.length}
                                </span>
                              </div>

                              {sExpanded && (
                                <div className="pl-5 space-y-0.5">
                                  {subj.notes.map((nt) => {
                                    const nSelected =
                                      hierarchyFilter.level === 'note' &&
                                      hierarchyFilter.noteId === nt.noteId;
                                    return (
                                      <button
                                        key={nt.noteId}
                                        type="button"
                                        onClick={() =>
                                          setHierarchyFilter({
                                            level: 'note',
                                            noteId: nt.noteId,
                                            noteTitle: nt.noteTitle,
                                            subjectName: subj.subjectName,
                                            notebookName: nb.notebookName,
                                          })
                                        }
                                        className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-[11px] text-left transition-colors ${
                                          nSelected
                                            ? 'bg-blue-600 text-white font-medium'
                                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                        }`}
                                      >
                                        <span className="truncate">{nt.noteTitle}</span>
                                        <span className="tabular-nums opacity-75 shrink-0">
                                          {nt.cards.length}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right Deck Cards Panel */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Scoped Review Launcher Banner (Review this Note / Review this Subject / Review entire Notebook) */}
            {activeScopeContext && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    {hierarchyFilter.level === 'note'
                      ? `Note: ${activeScopeContext.noteTitle}`
                      : hierarchyFilter.level === 'subject'
                        ? `Subject: ${activeScopeContext.subjectName}`
                        : `Notebook: ${activeScopeContext.notebookName}`}
                  </div>
                  <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                    Choose the exact hierarchy scope you want to review:
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {activeScopeContext.noteCards && activeScopeContext.noteTitle && (
                    <button
                      type="button"
                      onClick={() =>
                        startStudySession(
                          activeScopeContext.noteCards!,
                          `Note: ${activeScopeContext.noteTitle}`,
                          false
                        )
                      }
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1.5"
                    >
                      <Play className="w-3 h-3" /> {t.reviewThisNote} ({activeScopeContext.noteCards.length})
                    </button>
                  )}
                  {activeScopeContext.subjectCards && activeScopeContext.subjectName && (
                    <button
                      type="button"
                      onClick={() =>
                        startStudySession(
                          activeScopeContext.subjectCards!,
                          `Subject: ${activeScopeContext.subjectName}`,
                          false
                        )
                      }
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#1B1E24] text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 flex items-center gap-1.5"
                    >
                      <Play className="w-3 h-3" /> {t.reviewThisSubject} ({activeScopeContext.subjectCards.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      startStudySession(
                        activeScopeContext.notebookCards,
                        `Notebook: ${activeScopeContext.notebookName}`,
                        false
                      )
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] hover:bg-neutral-50 flex items-center gap-1.5"
                  >
                    <Play className="w-3 h-3" /> {t.reviewWholeNotebook} ({activeScopeContext.notebookCards.length})
                  </button>
                </div>
              </div>
            )}

            {/* Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'Total', value: stats.total, cls: 'text-neutral-900 dark:text-neutral-100' },
                { label: 'Due Now', value: stats.due, cls: 'text-amber-600 dark:text-amber-400' },
                { label: 'New', value: stats.fresh, cls: 'text-blue-600 dark:text-blue-400' },
                { label: 'Learning / Review', value: stats.learning, cls: 'text-indigo-600 dark:text-indigo-400' },
                { label: 'Mastered', value: stats.mastered, cls: 'text-emerald-600 dark:text-emerald-400' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] px-3.5 py-2.5"
                >
                  <div className="text-[11px] text-neutral-500">{s.label}</div>
                  <div className={`text-lg font-bold tabular-nums ${s.cls}`}>{s.value}</div>
                </div>
              ))}
            </div>

            {/* Search & Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24]">
                <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search questions, explanations, tags, topics..."
                  className="flex-1 bg-transparent text-xs outline-none text-neutral-900 dark:text-neutral-100"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-neutral-400 hover:text-neutral-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(['all', 'due', 'important', 'difficult'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setQuickFilter(k)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                      quickFilter === k
                        ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                        : 'bg-white dark:bg-[#1B1E24] border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {k === 'due' ? 'Due Only' : k}
                  </button>
                ))}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-lg text-xs border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] text-neutral-700 dark:text-neutral-200 outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="new">New</option>
                  <option value="learning">Learning</option>
                  <option value="review">Review</option>
                  <option value="mastered">Mastered</option>
                </select>
              </div>
            </div>

            {/* Cards Grid / List */}
            {filteredCards.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white/50 dark:bg-[#1B1E24]/50 py-14 px-6 text-center space-y-2">
                <AlertCircle className="w-7 h-7 text-neutral-400 mx-auto" />
                <div className="text-sm font-semibold text-neutral-700 dark:text-neutral-200">
                  No flashcards match this filter
                </div>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  Select text or an image inside any note and press Alt+F to generate high-yield cards with Gemini, or click New Flashcard above.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCards.map((card) => {
                  const due = isCardDue(card);
                  return (
                    <div
                      key={card.id}
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1B1E24] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-400">
                            <span className="font-medium text-neutral-600 dark:text-neutral-300">
                              {card.notebookName} · {card.subjectName}
                            </span>
                            {card.topic && (
                              <>
                                <span>·</span>
                                <span>{card.topic}</span>
                              </>
                            )}
                            <span>·</span>
                            <span
                              className={`capitalize font-medium ${
                                card.status === 'mastered'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : due
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-neutral-500'
                              }`}
                            >
                              {card.status}
                              {due ? ' (Due)' : ''}
                            </span>
                          </div>
                          {card.clinicalVignette && (
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 italic">
                              {card.clinicalVignette}
                            </p>
                          )}
                          <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                            {card.front}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateFlashcard(card.id, { isImportant: !card.isImportant })
                            }
                            title="Mark important"
                            className={`p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                              card.isImportant ? 'text-amber-500' : 'text-neutral-400'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateFlashcard(card.id, { isDifficult: !card.isDifficult })
                            }
                            title="Mark difficult"
                            className={`p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                              card.isDifficult ? 'text-rose-500' : 'text-neutral-400'
                            }`}
                          >
                            <Flame className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(card)}
                            title="Edit flashcard"
                            className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMovingCard({
                                card,
                                notebookName: card.notebookName || 'Personal Notebook',
                                subjectName: card.subjectName || 'General Medicine',
                                topic: card.topic || '',
                                preserveOrigin: true,
                              })
                            }
                            title="Move to Notebook / Subject"
                            className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                          >
                            <FolderInput className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateFlashcard(card.id)}
                            title="Duplicate flashcard"
                            className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteFlashcard(card.id)}
                            title="Delete flashcard"
                            className="p-1.5 rounded text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed border-t border-neutral-100 dark:border-neutral-800 pt-2">
                        {card.back}
                      </div>

                      {card.explanation && (
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                          <span className="font-semibold text-neutral-600 dark:text-neutral-300">
                            Explanation:
                          </span>{' '}
                          {card.explanation}
                        </div>
                      )}

                      {card.imageDataUrl && (
                        <div className="pt-1">
                          <CardImagePreview
                            src={card.imageDataUrl}
                            cropRect={card.imageCropRect}
                            annotations={card.imageAnnotations}
                            caption={card.imageCaption}
                            onZoom={() => setLightboxCard(card)}
                          />
                        </div>
                      )}

                      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
                        <div className="flex items-center gap-2 flex-wrap">
                          {card.tags.length > 0 && <span>#{card.tags.join(' #')}</span>}
                          {card.repetitions > 0 && (
                            <span className="tabular-nums">
                              · Reviewed {card.repetitions}× · Stability {card.stability}d
                            </span>
                          )}
                        </div>
                        {(card.sourceNoteId || card.noteId) && (
                          <button
                            type="button"
                            onClick={() => openNote((card.sourceNoteId || card.noteId)!)}
                            className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                          >
                            Source: {card.sourceNoteTitle || card.noteTitle}{' '}
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lightbox Zoom Modal */}
      {lightboxCard?.imageDataUrl && (
        <div
          onClick={() => setLightboxCard(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-6"
        >
          <div onClick={(e) => e.stopPropagation()} className="relative max-w-4xl max-h-[88vh]">
            <button
              type="button"
              onClick={() => setLightboxCard(null)}
              className="absolute -top-10 right-0 px-3 py-1 rounded-lg bg-white/15 text-white text-xs hover:bg-white/25"
            >
              Close
            </button>
            <img
              src={lightboxCard.imageDataUrl}
              alt={lightboxCard.imageCaption || 'Flashcard figure'}
              className="max-h-[82vh] max-w-full rounded-xl object-contain bg-white"
            />
          </div>
        </div>
      )}

      {/* Create / Edit Flashcard Modal */}
      {editorModal && (
        <div
          onClick={() => setEditorModal(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveModal}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                {editorModal.editingId ? 'Edit Flashcard (Preserves Review History)' : t.newFlashcard}
              </div>
              <button
                type="button"
                onClick={() => setEditorModal(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">Notebook</label>
                <input
                  type="text"
                  value={editorModal.notebookName}
                  onChange={(e) =>
                    setEditorModal({ ...editorModal, notebookName: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">Subject</label>
                <input
                  type="text"
                  value={editorModal.subjectName}
                  onChange={(e) =>
                    setEditorModal({ ...editorModal, subjectName: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">Topic / Note</label>
                <input
                  type="text"
                  value={editorModal.topic}
                  onChange={(e) => setEditorModal({ ...editorModal, topic: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">
                Clinical Vignette (Optional)
              </label>
              <textarea
                rows={2}
                value={editorModal.clinicalVignette}
                onChange={(e) =>
                  setEditorModal({ ...editorModal, clinicalVignette: e.target.value })
                }
                placeholder="Optional short patient presentation..."
                className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
              />
            </div>

            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">{t.questionFront}</label>
              <textarea
                rows={3}
                required
                value={editorModal.front}
                onChange={(e) => setEditorModal({ ...editorModal, front: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
              />
            </div>

            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">{t.answerBack}</label>
              <textarea
                rows={3}
                required
                value={editorModal.back}
                onChange={(e) => setEditorModal({ ...editorModal, back: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
              />
            </div>

            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">
                Detailed Explanation
              </label>
              <textarea
                rows={2}
                value={editorModal.explanation}
                onChange={(e) => setEditorModal({ ...editorModal, explanation: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">{t.tags}</label>
                <input
                  type="text"
                  value={editorModal.tagsInput}
                  onChange={(e) => setEditorModal({ ...editorModal, tagsInput: e.target.value })}
                  placeholder="Cardiology, Pharmacology"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                />
              </div>
              <div className="flex items-center gap-4 pb-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorModal.isImportant}
                    onChange={(e) =>
                      setEditorModal({ ...editorModal, isImportant: e.target.checked })
                    }
                  />
                  Important
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorModal.isDifficult}
                    onChange={(e) =>
                      setEditorModal({ ...editorModal, isDifficult: e.target.checked })
                    }
                  />
                  Difficult
                </label>
              </div>
            </div>

            {/* Image Attachment & Crop/Annotate */}
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-neutral-700 dark:text-neutral-200">
                  Diagram / Clinical Image
                </span>
                <div className="flex items-center gap-2">
                  <input
                    ref={modalFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        setEditorModal((prev) =>
                          prev
                            ? {
                                ...prev,
                                imageDataUrl: String(reader.result),
                                imageAnnotations: [],
                                imageCropRect: undefined,
                              }
                            : prev
                        );
                      };
                      reader.readAsDataURL(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => modalFileRef.current?.click()}
                    className="px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" /> {editorModal.imageDataUrl ? 'Replace' : 'Upload'}
                  </button>
                  {editorModal.imageDataUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => setAnnotatingModalImage(true)}
                        className="px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                      >
                        <Crop className="w-3 h-3" /> Crop &amp; Annotate
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditorModal({
                            ...editorModal,
                            imageDataUrl: '',
                            imageAnnotations: [],
                            imageCropRect: undefined,
                          })
                        }
                        className="px-2 py-1 rounded-md text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </div>

              {editorModal.imageDataUrl && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <CardImagePreview
                    src={editorModal.imageDataUrl}
                    cropRect={editorModal.imageCropRect}
                    annotations={editorModal.imageAnnotations}
                    caption={editorModal.imageCaption}
                  />
                  <div className="space-y-2">
                    <div>
                      <label className="block text-[11px] text-neutral-500 mb-1">Show Image On</label>
                      <select
                        value={editorModal.imageSide}
                        onChange={(e) =>
                          setEditorModal({
                            ...editorModal,
                            imageSide: e.target.value as 'front' | 'back' | 'both',
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                      >
                        <option value="front">Front (Question)</option>
                        <option value="back">Back (Answer)</option>
                        <option value="both">Both Sides</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-neutral-500 mb-1">Caption</label>
                      <input
                        type="text"
                        value={editorModal.imageCaption}
                        onChange={(e) =>
                          setEditorModal({ ...editorModal, imageCaption: e.target.value })
                        }
                        placeholder="Optional caption..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setEditorModal(null)}
                className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inline Crop & Annotate Modal for Card Image */}
      {annotatingModalImage && editorModal?.imageDataUrl && (
        <ImageAnnotatorModal
          image={
            {
              id: 'flashcard-img-edit',
              src: editorModal.imageDataUrl,
              x: 0,
              y: 0,
              width: 500,
              height: 400,
              rotation: 0,
              opacity: 1,
              zIndex: 1,
              locked: false,
              borderStyle: 'none',
              shadowStyle: 'none',
              caption: editorModal.imageCaption,
              ocrText: '',
              wrapText: false,
              annotations: editorModal.imageAnnotations,
              cropRect: editorModal.imageCropRect,
            } satisfies FloatingImage
          }
          onSave={(patch) => {
            setEditorModal((prev) =>
              prev
                ? {
                    ...prev,
                    imageAnnotations: patch.annotations || prev.imageAnnotations,
                    imageCropRect: patch.cropRect ?? prev.imageCropRect,
                  }
                : prev
            );
          }}
          onClose={() => setAnnotatingModalImage(false)}
        />
      )}

      {/* Move Collection Modal (preserves source origin by default) */}
      {movingCard && (
        <div
          onClick={() => setMovingCard(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              moveFlashcardCollection(movingCard.card.id, {
                notebookName: movingCard.notebookName.trim() || 'Personal Notebook',
                subjectName: movingCard.subjectName.trim() || 'General Medicine',
                topic: movingCard.topic.trim() || movingCard.card.topic,
                preserveOrigin: movingCard.preserveOrigin,
              });
              setMovingCard(null);
            }}
            className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Move Flashcard</h3>
              <button type="button" onClick={() => setMovingCard(null)}>
                <X className="w-4 h-4 text-neutral-400" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">Notebook</label>
              <input
                type="text"
                value={movingCard.notebookName}
                onChange={(e) => setMovingCard({ ...movingCard, notebookName: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
              />
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">Subject</label>
              <input
                type="text"
                value={movingCard.subjectName}
                onChange={(e) => setMovingCard({ ...movingCard, subjectName: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
              />
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">Topic</label>
              <input
                type="text"
                value={movingCard.topic}
                onChange={(e) => setMovingCard({ ...movingCard, topic: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
              />
            </div>
            <label className="flex items-center gap-2 text-[11px] text-neutral-600 dark:text-neutral-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={movingCard.preserveOrigin}
                onChange={(e) => setMovingCard({ ...movingCard, preserveOrigin: e.target.checked })}
              />
              Preserve link to original source note ({movingCard.card.sourceNoteTitle || movingCard.card.noteTitle})
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMovingCard(null)}
                className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
              >
                Move Card
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
