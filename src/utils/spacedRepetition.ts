import type { Flashcard, FlashcardRating, Folder, Note } from '../types/remonote';
import { resolveNoteHierarchy } from './noteContextExtractor';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function normalizeFlashcard(
  raw: Flashcard,
  notes: Note[] = [],
  folders: Folder[] = []
): Flashcard {
  const sourceNoteId = raw.sourceNoteId ?? raw.noteId ?? null;
  const note = sourceNoteId ? notes.find((n) => n.id === sourceNoteId) : undefined;
  const hierarchy = note ? resolveNoteHierarchy(note, folders) : null;

  const repetitions = typeof raw.repetitions === 'number' ? raw.repetitions : 0;
  const status =
    raw.status ??
    (repetitions === 0
      ? 'new'
      : (raw.intervalDays || 0) >= 21
        ? 'mastered'
        : (raw.intervalDays || 0) >= 1
          ? 'review'
          : 'learning');

  return {
    ...raw,
    noteId: raw.noteId ?? sourceNoteId,
    sourceNoteId,
    sourceNoteTitle: raw.sourceNoteTitle || raw.noteTitle || note?.title || 'Standalone Card',
    noteTitle: raw.noteTitle || raw.sourceNoteTitle || note?.title || 'Standalone Card',
    notebookId: raw.notebookId ?? hierarchy?.notebookId ?? null,
    notebookName: raw.notebookName || hierarchy?.notebookName || 'Personal Notebook',
    subjectId: raw.subjectId ?? hierarchy?.subjectId ?? null,
    subjectName: raw.subjectName || hierarchy?.subjectName || 'General Medicine',
    topic: raw.topic || raw.noteTitle || note?.title || 'Core Clinical Concepts',
    status,
    stability: typeof raw.stability === 'number' ? raw.stability : repetitions > 0 ? Math.max(1, repetitions * 1.6) : 0,
    difficulty: typeof raw.difficulty === 'number' ? raw.difficulty : 5,
    intervalDays: typeof raw.intervalDays === 'number' ? raw.intervalDays : repetitions > 0 ? Math.max(1, repetitions * 2) : 0,
    lapses: typeof raw.lapses === 'number' ? raw.lapses : 0,
    nextReviewAt:
      raw.nextReviewAt !== undefined
        ? raw.nextReviewAt
        : raw.lastReviewedAt
          ? raw.lastReviewedAt + DAY_MS
          : null,
    reviewHistory: Array.isArray(raw.reviewHistory) ? raw.reviewHistory : [],
    updatedAt: raw.updatedAt ?? raw.lastReviewedAt ?? raw.createdAt,
    noteBasis: raw.noteBasis || 'from-notes',
    imageSide: raw.imageSide || 'front',
    isImportant: Boolean(raw.isImportant),
    isDifficult: Boolean(raw.isDifficult),
  };
}

function computeNextSchedule(
  card: Flashcard,
  rating: FlashcardRating,
  now = Date.now()
): {
  status: NonNullable<Flashcard['status']>;
  stability: number;
  difficulty: number;
  intervalDays: number;
  lapses: number;
  nextReviewAt: number;
  repetitions: number;
} {
  const prevStability = card.stability ?? 0;
  const prevDifficulty = card.difficulty ?? 5;
  const prevReps = card.repetitions ?? 0;
  const prevLapses = card.lapses ?? 0;

  // FSRS-inspired stability & difficulty transitions
  let difficulty = prevDifficulty;
  if (rating === 'again') difficulty = Math.min(10, prevDifficulty + 1.3);
  else if (rating === 'hard') difficulty = Math.min(10, prevDifficulty + 0.45);
  else if (rating === 'good') difficulty = Math.max(1, prevDifficulty - 0.15);
  else if (rating === 'easy') difficulty = Math.max(1, prevDifficulty - 0.75);

  const easeFactor = Math.max(1.25, 2.7 - difficulty * 0.12);

  if (rating === 'again') {
    const nextReviewAt = now + 10 * MINUTE_MS;
    return {
      status: 'learning',
      stability: Math.max(0.4, prevStability * 0.35),
      difficulty: Math.round(difficulty * 100) / 100,
      intervalDays: 0.007, // ~10 min
      lapses: prevLapses + 1,
      nextReviewAt,
      repetitions: prevReps + 1,
    };
  }

  let intervalDays: number;
  let stability: number;

  if (prevReps === 0 || prevStability < 0.5) {
    if (rating === 'hard') {
      intervalDays = 0.5; // 12h
      stability = 0.8;
    } else if (rating === 'good') {
      intervalDays = 1;
      stability = 1.4;
    } else {
      // easy
      intervalDays = 4;
      stability = 4;
    }
  } else {
    const base = Math.max(1, prevStability);
    if (rating === 'hard') {
      intervalDays = Math.max(1, Math.round(base * 1.2 * 10) / 10);
      stability = Math.max(1, base * 1.2);
    } else if (rating === 'good') {
      intervalDays = Math.max(1, Math.round(base * easeFactor));
      stability = Math.max(1.5, base * easeFactor);
    } else {
      // easy
      intervalDays = Math.max(2, Math.round(base * easeFactor * 1.38));
      stability = Math.max(2.5, base * easeFactor * 1.38);
    }
  }

  intervalDays = Math.min(365, intervalDays);
  const nextReviewAt = now + Math.round(intervalDays * DAY_MS);
  const status: NonNullable<Flashcard['status']> =
    intervalDays >= 21 ? 'mastered' : intervalDays >= 1 ? 'review' : 'learning';

  return {
    status,
    stability: Math.round(stability * 100) / 100,
    difficulty: Math.round(difficulty * 100) / 100,
    intervalDays,
    lapses: prevLapses,
    nextReviewAt,
    repetitions: prevReps + 1,
  };
}

export function rateFlashcard(card: Flashcard, rating: FlashcardRating, now = Date.now()): Flashcard {
  const next = computeNextSchedule(card, rating, now);
  const history = [...(card.reviewHistory || []), { reviewedAt: now, rating, intervalDays: next.intervalDays }];
  return {
    ...card,
    ...next,
    lastReviewedAt: now,
    updatedAt: now,
    reviewHistory: history,
    isDifficult: rating === 'again' ? true : rating === 'easy' ? false : card.isDifficult,
  };
}

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays < 0.02) return '10m';
  if (intervalDays < 1) {
    const hrs = Math.max(1, Math.round(intervalDays * 24));
    return `${hrs}h`;
  }
  if (intervalDays < 30) {
    const d = Math.round(intervalDays);
    return `${d}d`;
  }
  const months = Math.round((intervalDays / 30) * 10) / 10;
  return `${months}mo`;
}

export function previewNextIntervals(card: Flashcard): Record<FlashcardRating, string> {
  const now = Date.now();
  return {
    again: formatIntervalLabel(computeNextSchedule(card, 'again', now).intervalDays),
    hard: formatIntervalLabel(computeNextSchedule(card, 'hard', now).intervalDays),
    good: formatIntervalLabel(computeNextSchedule(card, 'good', now).intervalDays),
    easy: formatIntervalLabel(computeNextSchedule(card, 'easy', now).intervalDays),
  };
}

export function isCardDue(card: Flashcard, now = Date.now()): boolean {
  if (!card.lastReviewedAt || card.status === 'new') return true;
  if (!card.nextReviewAt) return true;
  return card.nextReviewAt <= now;
}

export function countReviewedToday(cards: Flashcard[], now = Date.now()): number {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const dayStartMs = startOfDay.getTime();

  let count = 0;
  for (const c of cards) {
    if (c.reviewHistory && c.reviewHistory.length > 0) {
      if (c.reviewHistory.some((ev) => ev.reviewedAt >= dayStartMs)) {
        count += 1;
      }
    } else if (c.lastReviewedAt && c.lastReviewedAt >= dayStartMs) {
      count += 1;
    }
  }
  return count;
}

export function sortStudyQueue(cards: Flashcard[], now = Date.now()): Flashcard[] {
  return [...cards].sort((a, b) => {
    const aDue = isCardDue(a, now) ? 0 : 1;
    const bDue = isCardDue(b, now) ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;

    const aNew = a.status === 'new' || a.repetitions === 0 ? 0 : 1;
    const bNew = b.status === 'new' || b.repetitions === 0 ? 0 : 1;
    if (aNew !== bNew) return aNew - bNew;

    return (a.nextReviewAt || a.createdAt) - (b.nextReviewAt || b.createdAt);
  });
}
