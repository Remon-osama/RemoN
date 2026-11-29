import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  Flashcard,
  Folder,
  MedicalTemplate,
  Note,
  WorkspaceBackupSnapshot,
} from '../types/remonote';

interface RemoNoteDBSchema extends DBSchema {
  notes: {
    key: string;
    value: Note;
    indexes: {
      'by-folder': string;
      'by-updated': number;
    };
  };
  folders: {
    key: string;
    value: Folder;
  };
  flashcards: {
    key: string;
    value: Flashcard;
  };
  templates: {
    key: string;
    value: MedicalTemplate;
  };
  settings: {
    key: string;
    value: AppSettings;
  };
  meta: {
    key: string;
    value: {
      key: string;
      value: unknown;
      updatedAt: number;
    };
  };
  mediaAssets: {
    key: string;
    value: {
      id: string;
      dataUrl: string;
      updatedAt: number;
    };
  };
}

const DB_NAME = 'remonote-local-db';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<RemoNoteDBSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<RemoNoteDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<RemoNoteDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('notes')) {
          const noteStore = db.createObjectStore('notes', { keyPath: 'id' });
          noteStore.createIndex('by-folder', 'folderId');
          noteStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('flashcards')) {
          db.createObjectStore('flashcards', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('templates')) {
          db.createObjectStore('templates', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('mediaAssets')) {
          db.createObjectStore('mediaAssets', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveMediaAsset(id: string, dataUrl: string): Promise<void> {
  if (!id || !dataUrl) return;
  try {
    const db = await getDB();
    await db.put('mediaAssets', { id, dataUrl, updatedAt: Date.now() });
  } catch {
    // ignore IDB errors on restricted origins
  }
}

export async function loadMediaAsset(id: string): Promise<string | null> {
  if (!id) return null;
  try {
    const db = await getDB();
    const rec = await db.get('mediaAssets', id);
    return rec?.dataUrl || null;
  } catch {
    return null;
  }
}

export async function deleteMediaAsset(id: string): Promise<void> {
  if (!id) return;
  try {
    const db = await getDB();
    await db.delete('mediaAssets', id);
  } catch {
    // ignore IDB errors
  }
}

const LS_WORKSPACE_KEY = 'remonote-ls-workspace-v1';
const LS_AUTOBACKUPS_KEY = 'remonote-ls-autobackups-v1';
const LS_RECOVERY_KEY = 'remonote-ls-recovery-v1';

interface LocalWorkspaceMirror {
  notes: Note[];
  folders: Folder[];
  flashcards: Flashcard[];
  templates: MedicalTemplate[];
  settings?: AppSettings;
  initialized: boolean;
  searchHistory?: string[];
}

function readLocalStorageMirror(): LocalWorkspaceMirror | null {
  try {
    const raw = window.localStorage.getItem(LS_WORKSPACE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceMirror>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : [],
      templates: Array.isArray(parsed.templates) ? parsed.templates : [],
      settings: parsed.settings,
      initialized: Boolean(parsed.initialized),
      searchHistory: Array.isArray(parsed.searchHistory) ? parsed.searchHistory : [],
    };
  } catch {
    return null;
  }
}

function slimFlashcardsForLocalStorage(cards: Flashcard[]): Flashcard[] {
  return cards.map((c) =>
    c.imageDataUrl && c.imageDataUrl.startsWith('data:') && c.imageDataUrl.length > 16_000 && c.imageAssetId
      ? { ...c, imageDataUrl: '' }
      : c
  );
}

function writeLocalStorageMirror(updater: (cur: LocalWorkspaceMirror) => LocalWorkspaceMirror): void {
  try {
    const cur = readLocalStorageMirror() ?? {
      notes: [],
      folders: [],
      flashcards: [],
      templates: [],
      initialized: true,
      searchHistory: [],
    };
    const next = updater(cur);
    const preparedNext: LocalWorkspaceMirror = {
      ...next,
      flashcards: slimFlashcardsForLocalStorage(next.flashcards),
    };
    try {
      window.localStorage.setItem(LS_WORKSPACE_KEY, JSON.stringify(preparedNext));
    } catch {
      // If oversized embedded base64 images hit localStorage quota, store text/metadata snapshot
      const slimNotes = preparedNext.notes.map((n) => ({
        ...n,
        floatingImages: n.floatingImages.map((img) =>
          img.src.startsWith('data:') && img.src.length > 64_000
            ? { ...img, src: '' }
            : img
        ),
      }));
      const slimCards = preparedNext.flashcards.map((c) =>
        c.imageDataUrl && c.imageDataUrl.startsWith('data:') && c.imageDataUrl.length > 4_000
          ? { ...c, imageDataUrl: '' }
          : c
      );
      try {
        window.localStorage.setItem(
          LS_WORKSPACE_KEY,
          JSON.stringify({ ...preparedNext, notes: slimNotes, flashcards: slimCards })
        );
      } catch {
        // Ignore quota error; IndexedDB holds full binary payload if available
      }
    }
  } catch {
    // Ignore localStorage unavailability
  }
}

export async function loadAllWorkspaceData() {
  const ls = readLocalStorageMirror();
  if (ls && (ls.initialized || ls.notes.length > 0)) {
    // Rehydrate any oversized image blobs from IndexedDB if stripped in localStorage due to quota
    const needsImageRehydrate = ls.notes.some((n) =>
      n.floatingImages.some((img) => img.src === '')
    );
    const needsFlashcardAssetRehydrate = ls.flashcards.some(
      (c) => Boolean(c.imageAssetId) && !c.imageDataUrl
    );
    if (needsImageRehydrate || needsFlashcardAssetRehydrate) {
      try {
        const db = await getDB();
        if (needsImageRehydrate) {
          const dbNotes = await db.getAll('notes');
          const dbById = new Map(dbNotes.map((n) => [n.id, n]));
          ls.notes = ls.notes.map((n) => {
            const dbNote = dbById.get(n.id);
            if (!dbNote) return n;
            const imgById = new Map(dbNote.floatingImages.map((im) => [im.id, im.src]));
            return {
              ...n,
              floatingImages: n.floatingImages.map((im) =>
                im.src === '' && imgById.get(im.id) ? { ...im, src: imgById.get(im.id)! } : im
              ),
            };
          });
        }
        if (needsFlashcardAssetRehydrate) {
          const assets = await db.getAll('mediaAssets');
          const assetMap = new Map(assets.map((a) => [a.id, a.dataUrl]));
          const dbCards = await db.getAll('flashcards');
          const dbCardMap = new Map(dbCards.map((c) => [c.id, c.imageDataUrl]));
          ls.flashcards = ls.flashcards.map((c) => {
            if (!c.imageAssetId || c.imageDataUrl) return c;
            const restored = assetMap.get(c.imageAssetId) || dbCardMap.get(c.id) || '';
            return restored ? { ...c, imageDataUrl: restored } : c;
          });
        }
      } catch {
        // Ignore IDB unavailability
      }
    }

    return {
      notes: ls.notes,
      folders: ls.folders,
      flashcards: ls.flashcards,
      templates: ls.templates,
      settings: ls.settings,
      initialized: ls.initialized,
      searchHistory: ls.searchHistory || [],
    };
  }

  // First-load migration from IndexedDB if user had prior notes stored there
  try {
    const db = await getDB();
    const [notes, folders, flashcards, templates, settings, seededFlag, searchHistoryMeta] =
      await Promise.all([
        db.getAll('notes'),
        db.getAll('folders'),
        db.getAll('flashcards'),
        db.getAll('templates'),
        db.get('settings', 'singleton'),
        db.get('meta', 'initialized'),
        db.get('meta', 'searchHistory'),
      ]);

    const initialized = Boolean(seededFlag?.value);
    const searchHistory = Array.isArray(searchHistoryMeta?.value)
      ? (searchHistoryMeta.value as string[])
      : [];

    if (initialized || notes.length > 0) {
      writeLocalStorageMirror(() => ({
        notes,
        folders,
        flashcards,
        templates,
        settings,
        initialized,
        searchHistory,
      }));
      return {
        notes,
        folders,
        flashcards,
        templates,
        settings,
        initialized,
        searchHistory,
      };
    }
  } catch {
    // Ignore IDB errors on restricted/file origins
  }

  return {
    notes: [],
    folders: [],
    flashcards: [],
    templates: [],
    settings: undefined,
    initialized: false,
    searchHistory: [],
  };
}

export async function saveNoteToDB(note: Note): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    notes: [...cur.notes.filter((n) => n.id !== note.id), note],
  }));
  try {
    const db = await getDB();
    await db.put('notes', note);
  } catch {
    // localStorage is primary
  }
}

export async function saveNotesBatchToDB(notes: Note[]): Promise<void> {
  writeLocalStorageMirror((cur) => {
    const ids = new Set(notes.map((n) => n.id));
    return {
      ...cur,
      notes: [...cur.notes.filter((n) => !ids.has(n.id)), ...notes],
    };
  });
  try {
    const db = await getDB();
    const tx = db.transaction('notes', 'readwrite');
    await Promise.all([...notes.map((n) => tx.store.put(n)), tx.done]);
  } catch {
    // localStorage is primary
  }
}

export async function deleteNoteFromDB(noteId: string): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    notes: cur.notes.filter((n) => n.id !== noteId),
  }));
  try {
    const db = await getDB();
    await db.delete('notes', noteId);
  } catch {
    // localStorage is primary
  }
}

export async function saveFolderToDB(folder: Folder): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    folders: [...cur.folders.filter((f) => f.id !== folder.id), folder],
  }));
  try {
    const db = await getDB();
    await db.put('folders', folder);
  } catch {
    // localStorage is primary
  }
}

export async function saveFoldersBatchToDB(folders: Folder[]): Promise<void> {
  writeLocalStorageMirror((cur) => {
    const ids = new Set(folders.map((f) => f.id));
    return {
      ...cur,
      folders: [...cur.folders.filter((f) => !ids.has(f.id)), ...folders],
    };
  });
  try {
    const db = await getDB();
    const tx = db.transaction('folders', 'readwrite');
    await Promise.all([...folders.map((f) => tx.store.put(f)), tx.done]);
  } catch {
    // localStorage is primary
  }
}

export async function deleteFolderFromDB(folderId: string): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    folders: cur.folders.filter((f) => f.id !== folderId),
  }));
  try {
    const db = await getDB();
    await db.delete('folders', folderId);
  } catch {
    // localStorage is primary
  }
}

export async function saveFlashcardToDB(card: Flashcard): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    flashcards: [...cur.flashcards.filter((c) => c.id !== card.id), card],
  }));
  try {
    const db = await getDB();
    await db.put('flashcards', card);
  } catch {
    // localStorage is primary
  }
}

export async function deleteFlashcardFromDB(cardId: string): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    flashcards: cur.flashcards.filter((c) => c.id !== cardId),
  }));
  try {
    const db = await getDB();
    await db.delete('flashcards', cardId);
  } catch {
    // localStorage is primary
  }
}

export async function saveTemplateToDB(template: MedicalTemplate): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    templates: [...cur.templates.filter((t) => t.id !== template.id), template],
  }));
  try {
    const db = await getDB();
    await db.put('templates', template);
  } catch {
    // localStorage is primary
  }
}

export async function deleteTemplateFromDB(templateId: string): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    templates: cur.templates.filter((t) => t.id !== templateId),
  }));
  try {
    const db = await getDB();
    await db.delete('templates', templateId);
  } catch {
    // localStorage is primary
  }
}

export async function saveSettingsToDB(settings: AppSettings): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    settings,
  }));
  try {
    const db = await getDB();
    await db.put('settings', settings);
  } catch {
    // localStorage is primary
  }
}

export async function setMetaFlag(key: string, value: unknown): Promise<void> {
  if (key === 'initialized') {
    writeLocalStorageMirror((cur) => ({ ...cur, initialized: Boolean(value) }));
  } else if (key === 'searchHistory' && Array.isArray(value)) {
    writeLocalStorageMirror((cur) => ({ ...cur, searchHistory: value as string[] }));
  }
  try {
    const db = await getDB();
    await db.put('meta', { key, value, updatedAt: Date.now() });
  } catch {
    // localStorage is primary
  }
}

export async function clearAndRestoreWorkspace(payload: {
  notes: Note[];
  folders: Folder[];
  flashcards: Flashcard[];
  templates: MedicalTemplate[];
  settings: AppSettings;
}): Promise<void> {
  writeLocalStorageMirror((cur) => ({
    ...cur,
    notes: payload.notes,
    folders: payload.folders,
    flashcards: payload.flashcards,
    templates: payload.templates,
    settings: payload.settings,
    initialized: true,
  }));
  try {
    const db = await getDB();
    const tx = db.transaction(
      ['notes', 'folders', 'flashcards', 'templates', 'settings', 'meta'],
      'readwrite'
    );
    await Promise.all([
      tx.objectStore('notes').clear(),
      tx.objectStore('folders').clear(),
      tx.objectStore('flashcards').clear(),
      tx.objectStore('templates').clear(),
    ]);
    for (const n of payload.notes) await tx.objectStore('notes').put(n);
    for (const f of payload.folders) await tx.objectStore('folders').put(f);
    for (const c of payload.flashcards) await tx.objectStore('flashcards').put(c);
    for (const t of payload.templates) await tx.objectStore('templates').put(t);
    await tx.objectStore('settings').put(payload.settings);
    await tx.objectStore('meta').put({
      key: 'initialized',
      value: true,
      updatedAt: Date.now(),
    });
    await tx.done;
  } catch {
    // localStorage is primary
  }
}

export async function loadAutoBackups(): Promise<WorkspaceBackupSnapshot[]> {
  try {
    const raw = window.localStorage.getItem(LS_AUTOBACKUPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as WorkspaceBackupSnapshot[];
    }
  } catch {
    // ignore
  }
  try {
    const db = await getDB();
    const entry = await db.get('meta', 'autoBackups');
    return Array.isArray(entry?.value) ? (entry.value as WorkspaceBackupSnapshot[]) : [];
  } catch {
    return [];
  }
}

export async function saveAutoBackupSnapshot(
  snapshot: WorkspaceBackupSnapshot
): Promise<WorkspaceBackupSnapshot[]> {
  const existing = await loadAutoBackups();
  const next = [snapshot, ...existing].slice(0, 8);
  try {
    window.localStorage.setItem(LS_AUTOBACKUPS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors for snapshots
  }
  await setMetaFlag('autoBackups', next);
  return next;
}

export interface RecoveryCheckpoint {
  noteId: string;
  title: string;
  contentJSON: Record<string, unknown>;
  contentText: string;
  savedAt: number;
}

export async function saveRecoveryCheckpoint(cp: RecoveryCheckpoint): Promise<void> {
  try {
    window.localStorage.setItem(LS_RECOVERY_KEY, JSON.stringify(cp));
  } catch {
    // ignore
  }
  await setMetaFlag('recoveryCheckpoint', cp);
}

export async function loadRecoveryCheckpoint(): Promise<RecoveryCheckpoint | null> {
  try {
    const raw = window.localStorage.getItem(LS_RECOVERY_KEY);
    if (raw) return JSON.parse(raw) as RecoveryCheckpoint;
  } catch {
    // ignore
  }
  try {
    const db = await getDB();
    const entry = await db.get('meta', 'recoveryCheckpoint');
    return entry?.value ? (entry.value as RecoveryCheckpoint) : null;
  } catch {
    return null;
  }
}

export async function clearRecoveryCheckpoint(): Promise<void> {
  try {
    window.localStorage.removeItem(LS_RECOVERY_KEY);
  } catch {
    // ignore
  }
  try {
    const db = await getDB();
    await db.delete('meta', 'recoveryCheckpoint');
  } catch {
    // ignore
  }
}

export function validateWorkspaceBackup(parsed: unknown): {
  valid: boolean;
  reason?: string;
  stats?: { notes: number; folders: number; flashcards: number };
} {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, reason: 'Backup file is not a valid JSON object.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.notes)) {
    return { valid: false, reason: 'Missing or invalid notes array.' };
  }
  if (!Array.isArray(obj.folders)) {
    return { valid: false, reason: 'Missing or invalid folders array.' };
  }
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { valid: false, reason: 'Missing settings object.' };
  }
  for (const n of obj.notes) {
    if (!n || typeof n !== 'object' || typeof (n as Note).id !== 'string') {
      return { valid: false, reason: 'One or more note entries are malformed.' };
    }
  }
  for (const f of obj.folders) {
    if (!f || typeof f !== 'object' || typeof (f as Folder).id !== 'string') {
      return { valid: false, reason: 'One or more folder entries are malformed.' };
    }
  }
  return {
    valid: true,
    stats: {
      notes: obj.notes.length,
      folders: obj.folders.length,
      flashcards: Array.isArray(obj.flashcards) ? obj.flashcards.length : 0,
    },
  };
}
