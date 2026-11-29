import { create } from 'zustand';
import {
  BUILTIN_TEMPLATES,
  DEFAULT_COLOR_SHORTCUTS,
  DEFAULT_COMMAND_SHORTCUTS,
  DEFAULT_SETTINGS,
  SEED_FLASHCARDS,
  SEED_FOLDERS,
  SEED_NOTES,
} from '../data/seedData';
import {
  clearAndRestoreWorkspace,
  clearRecoveryCheckpoint,
  deleteFlashcardFromDB,
  deleteFolderFromDB,
  deleteMediaAsset,
  deleteNoteFromDB,
  deleteTemplateFromDB,
  loadAllWorkspaceData,
  loadAutoBackups,
  loadMediaAsset,
  loadRecoveryCheckpoint,
  saveAutoBackupSnapshot,
  saveFlashcardToDB,
  saveFolderToDB,
  saveFoldersBatchToDB,
  saveMediaAsset,
  saveNoteToDB,
  saveNotesBatchToDB,
  saveRecoveryCheckpoint,
  saveSettingsToDB,
  saveTemplateToDB,
  setMetaFlag,
  type RecoveryCheckpoint,
} from '../db/storage';
import {
  DEFAULT_AI_PREFERENCES,
  loadAiPreferences,
  loadSavedGeminiApiKey,
  saveAiPreferences,
} from '../services/geminiClient';
import type {
  ActiveWorkspaceView,
  AiChatMessage,
  AiConversation,
  AiPreferences,
  AppSettings,
  ColorShortcut,
  CommandActionId,
  CommandShortcut,
  CopiedFormatStyle,
  EditorPreset,
  Flashcard,
  FlashcardGeneratorRequest,
  FlashcardRating,
  FloatingImage,
  FloatingTextBox,
  Folder,
  HighYieldEntryOverride,
  HighYieldNoteAssignment,
  HighYieldNoteCache,
  HighYieldOverrides,
  InsertAiContentPayload,
  LectureMeta,
  MedicalTemplate,
  Note,
  NoteAiContextPayload,
  NoteComment,
  NoteTab,
  NoteVersion,
  WorkspaceBackupSnapshot,
} from '../types/remonote';
import {
  buildInitialHighYieldCache,
  extractHighYieldItemsForNote,
  loadHighYieldCache,
  loadHighYieldOverrides,
  loadRibbonHiddenFlag,
  saveHighYieldCache,
  saveHighYieldOverrides,
  saveRibbonHiddenFlag,
} from '../utils/highYieldEngine';
import { normalizeFlashcard, rateFlashcard } from '../utils/spacedRepetition';
import { bilingualSpellchecker } from '../utils/spellchecker';

export type SaveStatus = 'saved' | 'saving' | 'error';

export type EditorActionKind = 'insertImage' | 'insertTable' | 'exportPDF' | 'toggleFocus';

interface AppState {
  isHydrated: boolean;
  notes: Note[];
  folders: Folder[];
  flashcards: Flashcard[];
  templates: MedicalTemplate[];
  settings: AppSettings;
  activeView: ActiveWorkspaceView;
  activeNoteId: string | null;
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  searchHistory: string[];

  // Modals & UI panels
  globalSearchOpen: boolean;
  commandPaletteOpen: boolean;
  quickCaptureOpen: boolean;
  backlinksPanelOpen: boolean;
  settingsOpen: boolean;
  settingsTab: 'appearance' | 'editor' | 'shortcuts' | 'presets' | 'ai' | 'backup';
  tocOpen: boolean;
  distractionFree: boolean;
  focusPrevLayout: { sidebarCollapsed: boolean; splitScreenNoteId: string | null } | null;

  // Gemini AI Assistant & AI Flashcard Generation
  aiDrawerOpen: boolean;
  aiConversations: AiConversation[];
  activeAiConversationId: string | null;
  aiActiveContext: NoteAiContextPayload | null;
  aiPrefs: AiPreferences;
  aiHasApiKey: boolean;
  captureContextRequestSignal: { seq: number; purpose: 'ai' | 'flashcard' } | null;
  flashcardGeneratorRequest: FlashcardGeneratorRequest | null;
  insertAiContentSignal: InsertAiContentPayload | null;

  // Centralized High-Yield Notes & Jump-to-Source
  highYieldCacheByNote: Record<string, HighYieldNoteCache>;
  highYieldOverrides: HighYieldOverrides;
  jumpTargetSignal: {
    seq: number;
    noteId: string;
    blockId?: string | null;
    snippet?: string;
    charOffset?: number;
  } | null;

  // Split-screen, Format Painter, Lecture Mode, Backups
  splitScreenNoteId: string | null;
  splitRatio: number;
  focusedPane: 'primary' | 'secondary';
  lectureModeNoteId: string | null;
  formatPainterStyle: CopiedFormatStyle | null;
  editorActionSignal: { seq: number; action: EditorActionKind } | null;
  autoBackups: WorkspaceBackupSnapshot[];
  recoveryCheckpoint: RecoveryCheckpoint | null;

  // Actions
  hydrate: () => Promise<void>;
  setActiveView: (view: ActiveWorkspaceView) => void;
  openNote: (noteId: string) => void;
  closeNoteToDashboard: () => void;

  // Tabs & Split-Screen
  closeTab: (noteId: string) => void;
  reopenLastClosedTab: () => void;
  togglePinTab: (noteId: string) => void;
  reorderTabs: (fromIndex: number, toIndex: number) => void;
  openInSplitScreen: (noteId: string) => void;
  closeSplitScreen: () => void;
  setSplitRatio: (ratio: number) => void;
  setFocusedPane: (pane: 'primary' | 'secondary') => void;

  // Note CRUD
  createNote: (opts?: {
    folderId?: string | null;
    templateId?: string | null;
    title?: string;
    subtitle?: string;
    icon?: string;
    tags?: string[];
    isHighYield?: boolean;
    isUnfinished?: boolean;
    lectureMeta?: LectureMeta;
    contentJSON?: Record<string, unknown>;
    initialHTML?: string;
    contentText?: string;
    openImmediately?: boolean;
  }) => Note;
  updateNote: (
    noteId: string,
    patch: Partial<Note>,
    options?: { snapshotVersion?: boolean }
  ) => void;
  duplicateNote: (noteId: string) => Note | null;
  moveNotesToFolder: (noteIds: string[], folderId: string | null) => void;
  trashNotes: (noteIds: string[]) => void;
  restoreNotes: (noteIds: string[]) => void;
  permanentlyDeleteNotes: (noteIds: string[]) => void;
  archiveNotes: (noteIds: string[], archived: boolean) => void;
  toggleFavorite: (noteId: string) => void;
  togglePin: (noteId: string) => void;
  reorderNotes: (orderedIds: string[]) => void;
  restoreNoteVersion: (noteId: string, versionId: string) => void;
  saveManualSnapshot: (noteId: string) => void;

  // Note Comments
  addNoteComment: (noteId: string, comment: Omit<NoteComment, 'id' | 'createdAt' | 'resolved'>) => void;
  toggleResolveNoteComment: (noteId: string, commentId: string) => void;
  deleteNoteComment: (noteId: string, commentId: string) => void;

  // Floating images & free text boxes on active note
  addFloatingImage: (noteId: string, img: FloatingImage) => void;
  updateFloatingImage: (noteId: string, imgId: string, patch: Partial<FloatingImage>) => void;
  deleteFloatingImage: (noteId: string, imgId: string) => void;
  addFloatingTextBox: (noteId: string, box: FloatingTextBox) => void;
  updateFloatingTextBox: (noteId: string, boxId: string, patch: Partial<FloatingTextBox>) => void;
  deleteFloatingTextBox: (noteId: string, boxId: string) => void;

  // Folder CRUD
  createFolder: (opts: { name: string; parentId?: string | null; color?: string; icon?: string; description?: string }) => Folder;
  updateFolder: (folderId: string, patch: Partial<Folder>) => void;
  deleteFolder: (folderId: string) => void;
  duplicateFolder: (folderId: string) => void;
  toggleFolderExpanded: (folderId: string) => void;
  reorderFolders: (draggedId: string, targetId: string) => void;
  moveFolder: (folderId: string, newParentId: string | null) => void;

  // Flashcards
  addFlashcard: (
    card: Omit<Flashcard, 'id' | 'createdAt' | 'lastReviewedAt' | 'repetitions'> &
      Partial<Pick<Flashcard, 'lastReviewedAt' | 'repetitions'>>
  ) => Flashcard;
  updateFlashcard: (cardId: string, patch: Partial<Flashcard>) => void;
  deleteFlashcard: (cardId: string) => void;
  reviewFlashcard: (cardId: string, rating: FlashcardRating) => void;
  duplicateFlashcard: (cardId: string) => Flashcard | null;
  moveFlashcardCollection: (
    cardId: string,
    target: {
      notebookId?: string | null;
      notebookName?: string;
      subjectId?: string | null;
      subjectName?: string;
      topic?: string;
      preserveOrigin?: boolean;
      noteId?: string | null;
      noteTitle?: string;
    }
  ) => void;

  // Gemini AI Assistant & AI Flashcard Actions
  openAiAssistant: (opts?: { context?: NoteAiContextPayload | null; initialPrompt?: string }) => void;
  closeAiAssistant: () => void;
  setAiActiveContext: (ctx: NoteAiContextPayload | null) => void;
  refreshAiKeyPresence: () => void;
  updateAiPreferences: (patch: Partial<AiPreferences>) => void;
  createAiConversation: (opts?: { title?: string; noteId?: string | null; noteTitle?: string }) => AiConversation;
  selectAiConversation: (id: string) => void;
  renameAiConversation: (id: string, title: string) => void;
  deleteAiConversation: (id: string) => void;
  appendAiMessage: (conversationId: string, msg: AiChatMessage) => void;
  updateAiMessage: (conversationId: string, messageId: string, patch: Partial<AiChatMessage>) => void;
  requestLiveAiContextCapture: (purpose: 'ai' | 'flashcard') => void;
  openFlashcardGenerator: (req: Omit<FlashcardGeneratorRequest, 'seq'>) => void;
  closeFlashcardGenerator: () => void;
  insertAiResponseIntoNote: (payload: Omit<InsertAiContentPayload, 'seq'>) => void;
  clearInsertAiContentSignal: () => void;

  // Templates
  saveTemplate: (tpl: MedicalTemplate) => void;
  deleteTemplate: (tplId: string) => void;

  // Settings, Shortcuts & Ribbon
  updateSettings: (patch: Partial<AppSettings>) => void;
  setRibbonHidden: (hidden: boolean) => void;
  toggleRibbon: () => void;
  updateShortcut: (shortcutId: string, patch: Partial<ColorShortcut>) => void;
  addShortcut: (shortcut: ColorShortcut) => void;
  removeShortcut: (shortcutId: string) => void;
  restoreDefaultShortcuts: () => void;
  updateCommandShortcut: (id: CommandActionId, patch: Partial<CommandShortcut>) => void;
  restoreDefaultCommandShortcuts: () => void;
  addEditorPreset: (preset: EditorPreset) => void;
  deleteEditorPreset: (presetId: string) => void;
  addCustomWord: (word: string) => void;
  removeCustomWord: (word: string) => void;

  // Centralized High-Yield Notes
  rebuildHighYieldIndex: () => void;
  assignHighYieldNoteTopic: (noteId: string, assignment: HighYieldNoteAssignment) => void;
  updateHighYieldEntryOverride: (entryId: string, patch: Partial<HighYieldEntryOverride>) => void;
  resetHighYieldEntryOverride: (entryId: string) => void;
  jumpToHighYieldSource: (opts: {
    noteId: string;
    blockId?: string | null;
    snippet?: string;
    charOffset?: number;
  }) => void;
  clearJumpTargetSignal: () => void;

  // Search history
  addSearchTerm: (term: string) => void;

  // Backup restore & crash recovery
  restoreFullWorkspace: (payload: {
    notes: Note[];
    folders: Folder[];
    flashcards: Flashcard[];
    templates: MedicalTemplate[];
    settings: AppSettings;
  }) => Promise<void>;
  createAutoBackupNow: (label?: string) => Promise<void>;
  restoreAutoBackup: (backupId: string) => Promise<void>;
  recoverFromCheckpoint: () => void;
  dismissRecoveryCheckpoint: () => void;

  // UI toggles & modes
  setGlobalSearchOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setQuickCaptureOpen: (open: boolean) => void;
  setBacklinksPanelOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean, tab?: AppState['settingsTab']) => void;
  setTocOpen: (open: boolean) => void;
  setDistractionFree: (df: boolean) => void;
  setLectureModeNoteId: (noteId: string | null) => void;
  startLectureNote: (opts?: { folderId?: string | null; subject?: string; title?: string }) => Note;
  setFormatPainterStyle: (style: CopiedFormatStyle | null) => void;
  triggerEditorAction: (action: EditorActionKind) => void;
}

const noteSaveTimers = new Map<string, number>();
const LS_AI_CONVERSATIONS_KEY = 'remonote-ai-conversations-v1';

function loadSavedAiConversations(): AiConversation[] {
  try {
    const raw = window.localStorage.getItem(LS_AI_CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AiConversation[]) : [];
  } catch {
    return [];
  }
}

function persistAiConversations(conversations: AiConversation[]): void {
  // Store image blobs over 16KB in IndexedDB mediaAssets to avoid localStorage quota issues
  const slimmed = conversations.slice(0, 30).map((conv) => ({
    ...conv,
    messages: conv.messages.slice(-50).map((m) => ({
      ...m,
      attachments: m.attachments?.map((att) => {
        if (att.dataUrl && att.dataUrl.length > 16_000) {
          const assetId = att.assetId || `ai-att-${att.id}`;
          void saveMediaAsset(assetId, att.dataUrl);
          return { ...att, assetId, dataUrl: '' };
        }
        return att;
      }),
    })),
  }));
  try {
    window.localStorage.setItem(LS_AI_CONVERSATIONS_KEY, JSON.stringify(slimmed));
  } catch {
    // Ignore quota failure
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useAppStore = create<AppState>((set, get) => ({
  isHydrated: false,
  notes: [],
  folders: [],
  flashcards: [],
  templates: BUILTIN_TEMPLATES,
  settings: DEFAULT_SETTINGS,
  activeView: { type: 'folder', folderId: 'fld-arrhythmias' },
  activeNoteId: null,
  saveStatus: 'saved',
  lastSavedAt: null,
  searchHistory: [],

  globalSearchOpen: false,
  commandPaletteOpen: false,
  quickCaptureOpen: false,
  backlinksPanelOpen: false,
  settingsOpen: false,
  settingsTab: 'appearance',
  tocOpen: false,
  distractionFree: false,
  focusPrevLayout: null,

  aiDrawerOpen: false,
  aiConversations: [],
  activeAiConversationId: null,
  aiActiveContext: null,
  aiPrefs: DEFAULT_AI_PREFERENCES,
  aiHasApiKey: false,
  captureContextRequestSignal: null,
  flashcardGeneratorRequest: null,
  insertAiContentSignal: null,

  highYieldCacheByNote: {},
  highYieldOverrides: { noteAssignments: {}, entryEdits: {} },
  jumpTargetSignal: null,

  splitScreenNoteId: null,
  splitRatio: 0.5,
  focusedPane: 'primary',
  lectureModeNoteId: null,
  formatPainterStyle: null,
  editorActionSignal: null,
  autoBackups: [],
  recoveryCheckpoint: null,

  hydrate: async () => {
    try {
      const [data, autoBackups, recoveryCp] = await Promise.all([
        loadAllWorkspaceData(),
        loadAutoBackups(),
        loadRecoveryCheckpoint(),
      ]);

      const existingHyCache = loadHighYieldCache();
      const hyOverrides = loadHighYieldOverrides();
      const lsRibbonFlag = loadRibbonHiddenFlag();
      const aiPrefs = loadAiPreferences();
      const aiHasApiKey = Boolean(loadSavedGeminiApiKey());
      const rawAiConvs = loadSavedAiConversations();

      // Rehydrate any oversized AI chat image attachments from IndexedDB
      const aiConversations = await Promise.all(
        rawAiConvs.map(async (conv) => ({
          ...conv,
          messages: await Promise.all(
            conv.messages.map(async (m) => {
              if (!m.attachments || m.attachments.length === 0) return m;
              const rehydrated = await Promise.all(
                m.attachments.map(async (att) => {
                  if (!att.dataUrl && att.assetId) {
                    const loaded = await loadMediaAsset(att.assetId);
                    if (loaded) return { ...att, dataUrl: loaded };
                  }
                  return att;
                })
              );
              return { ...m, attachments: rehydrated };
            })
          ),
        }))
      );

      if (!data.initialized) {
        const initSettings: AppSettings = {
          ...DEFAULT_SETTINGS,
          ribbonHidden: lsRibbonFlag ?? DEFAULT_SETTINGS.ribbonHidden,
        };
        const normalizedSeedCards = SEED_FLASHCARDS.map((c) =>
          normalizeFlashcard(c, SEED_NOTES, SEED_FOLDERS)
        );
        await clearAndRestoreWorkspace({
          notes: SEED_NOTES,
          folders: SEED_FOLDERS,
          flashcards: normalizedSeedCards,
          templates: BUILTIN_TEMPLATES,
          settings: initSettings,
        });
        const hyCache = buildInitialHighYieldCache(SEED_NOTES, existingHyCache);
        saveHighYieldCache(hyCache);
        set({
          isHydrated: true,
          notes: SEED_NOTES,
          folders: SEED_FOLDERS,
          flashcards: normalizedSeedCards,
          templates: BUILTIN_TEMPLATES,
          settings: initSettings,
          activeNoteId: initSettings.lastOpenedNoteId,
          activeView: { type: 'folder', folderId: 'fld-arrhythmias' },
          highYieldCacheByNote: hyCache,
          highYieldOverrides: hyOverrides,
          aiPrefs,
          aiHasApiKey,
          aiConversations,
          activeAiConversationId: aiConversations[0]?.id ?? null,
          lastSavedAt: Date.now(),
          autoBackups,
          recoveryCheckpoint: null,
        });
      } else {
        const rawSettings = (data.settings || {}) as Partial<AppSettings>;
        const persistedCommands =
          rawSettings.commandShortcuts && rawSettings.commandShortcuts.length > 0
            ? rawSettings.commandShortcuts
            : DEFAULT_COMMAND_SHORTCUTS;
        const missingCommands = DEFAULT_COMMAND_SHORTCUTS.filter(
          (def) => !persistedCommands.some((c) => c.id === def.id)
        );
        const settings: AppSettings = {
          ...DEFAULT_SETTINGS,
          ...rawSettings,
          ribbonHidden:
            lsRibbonFlag !== null
              ? lsRibbonFlag
              : Boolean(rawSettings.ribbonHidden ?? DEFAULT_SETTINGS.ribbonHidden),
          commandShortcuts: [...persistedCommands, ...missingCommands],
          openTabs: Array.isArray(rawSettings.openTabs)
            ? rawSettings.openTabs
            : DEFAULT_SETTINGS.openTabs,
          closedTabHistory: Array.isArray(rawSettings.closedTabHistory)
            ? rawSettings.closedTabHistory
            : [],
        };
        bilingualSpellchecker.syncCustomDictionary(settings.customDictionary || []);
        const notes = data.notes.length > 0 ? data.notes : [];
        const templates = data.templates.length > 0 ? data.templates : BUILTIN_TEMPLATES;
        const normalizedCards = (data.flashcards || []).map((c) =>
          normalizeFlashcard(c, notes, data.folders)
        );

        // Filter persisted openTabs to existing non-trashed notes
        const validNoteIds = new Set(notes.filter((n) => !n.isTrashed).map((n) => n.id));
        const validTabs = (settings.openTabs || []).filter((t) => validNoteIds.has(t.noteId));
        const lastNoteExists = settings.lastOpenedNoteId && validNoteIds.has(settings.lastOpenedNoteId);
        const initialActiveId = lastNoteExists
          ? settings.lastOpenedNoteId
          : validTabs[0]?.noteId ?? notes.find((n) => !n.isTrashed)?.id ?? null;

        if (initialActiveId && !validTabs.some((t) => t.noteId === initialActiveId)) {
          validTabs.push({ noteId: initialActiveId, isPinned: false });
        }
        settings.openTabs = validTabs;

        // Check whether recovery checkpoint is newer than DB note
        let validRecovery: RecoveryCheckpoint | null = null;
        if (recoveryCp) {
          const dbNote = notes.find((n) => n.id === recoveryCp.noteId);
          if (dbNote && recoveryCp.savedAt > dbNote.updatedAt + 400) {
            validRecovery = recoveryCp;
          } else {
            void clearRecoveryCheckpoint();
          }
        }

        const hyCache = buildInitialHighYieldCache(notes, existingHyCache);
        saveHighYieldCache(hyCache);

        set({
          isHydrated: true,
          notes,
          folders: data.folders,
          flashcards: normalizedCards,
          templates,
          settings,
          activeNoteId: initialActiveId,
          activeView: { type: 'all' },
          highYieldCacheByNote: hyCache,
          highYieldOverrides: hyOverrides,
          aiPrefs,
          aiHasApiKey,
          aiConversations,
          activeAiConversationId: aiConversations[0]?.id ?? null,
          searchHistory: data.searchHistory,
          lastSavedAt: Date.now(),
          autoBackups,
          recoveryCheckpoint: validRecovery,
        });
      }
    } catch (err) {
      console.error('Hydration failed, falling back to defaults:', err);
      const hyCache = buildInitialHighYieldCache(SEED_NOTES, {});
      set({
        isHydrated: true,
        notes: SEED_NOTES,
        folders: SEED_FOLDERS,
        flashcards: SEED_FLASHCARDS.map((c) => normalizeFlashcard(c, SEED_NOTES, SEED_FOLDERS)),
        templates: BUILTIN_TEMPLATES,
        settings: DEFAULT_SETTINGS,
        activeNoteId: SEED_NOTES[0].id,
        highYieldCacheByNote: hyCache,
        aiPrefs: loadAiPreferences(),
        aiHasApiKey: Boolean(loadSavedGeminiApiKey()),
        aiConversations: loadSavedAiConversations(),
      });
    }
  },

  setActiveView: (view) => set({ activeView: view, activeNoteId: null }),

  openNote: (noteId) => {
    const now = Date.now();
    const { notes, settings } = get();
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;

    const existingTabs = settings.openTabs || [];
    const hasTab = existingTabs.some((t) => t.noteId === noteId);
    const nextTabs: NoteTab[] = hasTab
      ? existingTabs
      : [...existingTabs, { noteId, isPinned: false }];

    const updatedNote: Note = { ...target, lastOpenedAt: now };
    const updatedSettings: AppSettings = {
      ...settings,
      lastOpenedNoteId: noteId,
      openTabs: nextTabs,
    };

    set({
      activeNoteId: noteId,
      focusedPane: 'primary',
      notes: notes.map((n) => (n.id === noteId ? updatedNote : n)),
      settings: updatedSettings,
    });
    void saveNoteToDB(updatedNote);
    void saveSettingsToDB(updatedSettings);
  },

  closeNoteToDashboard: () => set({ activeNoteId: null }),

  closeTab: (noteId) => {
    const { settings, activeNoteId, splitScreenNoteId } = get();
    const tabs = settings.openTabs || [];
    const idx = tabs.findIndex((t) => t.noteId === noteId);
    if (idx === -1) return;

    const nextTabs = tabs.filter((t) => t.noteId !== noteId);
    const nextHistory = [noteId, ...(settings.closedTabHistory || []).filter((id) => id !== noteId)].slice(0, 15);
    let nextActive = activeNoteId;
    if (activeNoteId === noteId) {
      const neighbor = nextTabs[Math.min(idx, nextTabs.length - 1)];
      nextActive = neighbor ? neighbor.noteId : null;
    }

    const updatedSettings: AppSettings = {
      ...settings,
      openTabs: nextTabs,
      closedTabHistory: nextHistory,
      lastOpenedNoteId: nextActive,
    };
    set({
      settings: updatedSettings,
      activeNoteId: nextActive,
      splitScreenNoteId: splitScreenNoteId === noteId ? null : splitScreenNoteId,
    });
    void saveSettingsToDB(updatedSettings);
  },

  reopenLastClosedTab: () => {
    const { settings, notes } = get();
    const history = settings.closedTabHistory || [];
    const validId = history.find((id) => notes.some((n) => n.id === id && !n.isTrashed));
    if (!validId) return;
    const nextHistory = history.filter((id) => id !== validId);
    const updatedSettings: AppSettings = { ...settings, closedTabHistory: nextHistory };
    set({ settings: updatedSettings });
    get().openNote(validId);
  },

  togglePinTab: (noteId) => {
    const { settings } = get();
    const tabs = (settings.openTabs || []).map((t) =>
      t.noteId === noteId ? { ...t, isPinned: !t.isPinned } : t
    );
    // Keep pinned tabs cleanly ordered before unpinned tabs
    const sorted = [
      ...tabs.filter((t) => t.isPinned),
      ...tabs.filter((t) => !t.isPinned),
    ];
    get().updateSettings({ openTabs: sorted });
  },

  reorderTabs: (fromIndex, toIndex) => {
    const { settings } = get();
    const tabs = [...(settings.openTabs || [])];
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= tabs.length || toIndex >= tabs.length) return;
    const [moved] = tabs.splice(fromIndex, 1);
    tabs.splice(toIndex, 0, moved);
    get().updateSettings({ openTabs: tabs });
  },

  openInSplitScreen: (noteId) => {
    const { activeNoteId, notes } = get();
    const target = notes.find((n) => n.id === noteId && !n.isTrashed);
    if (!target) return;
    if (!activeNoteId) {
      get().openNote(noteId);
      return;
    }
    if (activeNoteId === noteId) {
      // Find another open tab or note to put on the right if user triggers split on same note
      const other = notes.find((n) => n.id !== noteId && !n.isTrashed);
      if (other) set({ splitScreenNoteId: other.id, focusedPane: 'secondary' });
      return;
    }
    set({ splitScreenNoteId: noteId, focusedPane: 'secondary' });
  },

  closeSplitScreen: () => set({ splitScreenNoteId: null, focusedPane: 'primary' }),

  setSplitRatio: (ratio) => set({ splitRatio: Math.max(0.25, Math.min(0.75, ratio)) }),

  setFocusedPane: (pane) => set({ focusedPane: pane }),

  createNote: (opts) => {
    const { settings, templates, notes, activeView } = get();
    const now = Date.now();
    const folderId =
      opts?.folderId !== undefined
        ? opts.folderId
        : activeView.type === 'folder'
          ? activeView.folderId
          : null;

    const tplId = opts?.templateId ?? settings.defaultTemplateId;
    const tpl = tplId ? templates.find((t) => t.id === tplId) : null;

    const initialJSON =
      opts?.contentJSON ??
      tpl?.contentJSON ?? {
        type: 'doc',
        content: [{ type: 'paragraph' }],
      };

    const openImmediately = opts?.openImmediately !== false;
    const newNote: Note = {
      id: uid('note'),
      title: opts?.title ?? (tpl ? `${tpl.name} — Untitled` : 'Untitled Medical Note'),
      subtitle: opts?.subtitle ?? '',
      icon: opts?.icon ?? tpl?.icon ?? '📝',
      folderId,
      tags: opts?.tags ? [...opts.tags] : [],
      isFavorite: activeView.type === 'favorites',
      isPinned: false,
      isArchived: false,
      isTrashed: false,
      trashedAt: null,
      isHighYield: opts?.isHighYield,
      isUnfinished: opts?.isUnfinished,
      comments: [],
      lectureMeta: opts?.lectureMeta,
      contentJSON: structuredClone(initialJSON),
      initialHTML: opts?.initialHTML,
      contentText: opts?.contentText ?? '',
      floatingImages: [],
      floatingTextBoxes: [],
      spacing: { ...settings.defaultSpacing },
      fontFamily: settings.defaultFontFamily,
      fontSize: settings.defaultFontSize,
      pageWidth: settings.defaultPageWidth,
      customBg: null,
      order: notes.length,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      versions: [],
    };

    const nextTabs = openImmediately
      ? [...(settings.openTabs || []), { noteId: newNote.id, isPinned: false }]
      : settings.openTabs || [];
    const updatedSettings: AppSettings = {
      ...settings,
      openTabs: nextTabs,
      lastOpenedNoteId: openImmediately ? newNote.id : settings.lastOpenedNoteId,
    };
    const nextHyCache = {
      ...get().highYieldCacheByNote,
      [newNote.id]: {
        noteId: newNote.id,
        noteUpdatedAt: newNote.updatedAt,
        items: extractHighYieldItemsForNote(newNote),
      },
    };
    saveHighYieldCache(nextHyCache);
    set({
      notes: [newNote, ...notes],
      activeNoteId: openImmediately ? newNote.id : get().activeNoteId,
      settings: updatedSettings,
      highYieldCacheByNote: nextHyCache,
      saveStatus: 'saved',
      lastSavedAt: now,
    });
    void saveNoteToDB(newNote);
    void saveSettingsToDB(updatedSettings);
    return newNote;
  },

  updateNote: (noteId, patch, options) => {
    const now = Date.now();
    set((state) => {
      const existing = state.notes.find((n) => n.id === noteId);
      if (!existing) return state;

      let versions = existing.versions;
      const lastVer = versions[0];
      const shouldAutoSnapshot =
        options?.snapshotVersion ||
        (!lastVer || now - lastVer.savedAt > 5 * 60 * 1000);

      if (shouldAutoSnapshot && (patch.contentJSON || patch.floatingImages || options?.snapshotVersion)) {
        const snapshot: NoteVersion = {
          id: uid('ver'),
          savedAt: now,
          title: existing.title,
          contentJSON: structuredClone(existing.contentJSON),
          floatingImages: structuredClone(existing.floatingImages),
        };
        versions = [snapshot, ...versions].slice(0, 25);
      }

      const updated: Note = {
        ...existing,
        ...patch,
        versions,
        updatedAt: now,
      };

      // Incremental single-note High-Yield synchronization (only re-extracts the edited note)
      let nextHyCache = state.highYieldCacheByNote;
      const needsHySync =
        patch.contentJSON !== undefined ||
        patch.isTrashed !== undefined ||
        patch.folderId !== undefined;
      if (needsHySync) {
        nextHyCache = { ...state.highYieldCacheByNote };
        if (updated.isTrashed) {
          delete nextHyCache[noteId];
        } else if (patch.contentJSON !== undefined || !nextHyCache[noteId]) {
          nextHyCache[noteId] = {
            noteId,
            noteUpdatedAt: now,
            items: extractHighYieldItemsForNote(updated),
          };
        } else {
          nextHyCache[noteId] = {
            ...nextHyCache[noteId],
            noteUpdatedAt: now,
          };
        }
      }

      if (patch.contentJSON) {
        void saveRecoveryCheckpoint({
          noteId,
          title: updated.title,
          contentJSON: updated.contentJSON,
          contentText: updated.contentText,
          savedAt: now,
        });
      }

      const existingTimer = noteSaveTimers.get(noteId);
      if (existingTimer) window.clearTimeout(existingTimer);

      const timer = window.setTimeout(async () => {
        try {
          const latest = get().notes.find((n) => n.id === noteId);
          if (latest) {
            await saveNoteToDB(latest);
            saveHighYieldCache(get().highYieldCacheByNote);
            await clearRecoveryCheckpoint();
            set({ saveStatus: 'saved', lastSavedAt: Date.now() });
          }
        } catch {
          set({ saveStatus: 'error' });
        }
      }, 320);
      noteSaveTimers.set(noteId, timer);

      return {
        notes: state.notes.map((n) => (n.id === noteId ? updated : n)),
        highYieldCacheByNote: nextHyCache,
        saveStatus: 'saving',
      };
    });
  },

  saveManualSnapshot: (noteId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {}, { snapshotVersion: true });
  },

  restoreNoteVersion: (noteId, versionId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    const version = existing.versions.find((v) => v.id === versionId);
    if (!version) return;
    // Always preserve current version cleanly before restoring
    get().updateNote(
      noteId,
      {
        title: version.title,
        contentJSON: structuredClone(version.contentJSON),
        floatingImages: structuredClone(version.floatingImages || []),
      },
      { snapshotVersion: true }
    );
  },

  duplicateNote: (noteId) => {
    const { notes } = get();
    const src = notes.find((n) => n.id === noteId);
    if (!src) return null;
    const now = Date.now();
    const copy: Note = {
      ...structuredClone(src),
      id: uid('note'),
      title: `${src.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      versions: [],
    };
    const nextHyCache = {
      ...get().highYieldCacheByNote,
      [copy.id]: {
        noteId: copy.id,
        noteUpdatedAt: copy.updatedAt,
        items: extractHighYieldItemsForNote(copy),
      },
    };
    saveHighYieldCache(nextHyCache);
    set({ notes: [copy, ...notes], highYieldCacheByNote: nextHyCache });
    void saveNoteToDB(copy);
    return copy;
  },

  moveNotesToFolder: (noteIds, folderId) => {
    const idSet = new Set(noteIds);
    const now = Date.now();
    const updatedNotes = get().notes.map((n) =>
      idSet.has(n.id) ? { ...n, folderId, isTrashed: false, isArchived: false, updatedAt: now } : n
    );
    const nextHyCache = { ...get().highYieldCacheByNote };
    for (const n of updatedNotes) {
      if (idSet.has(n.id)) {
        nextHyCache[n.id] = {
          noteId: n.id,
          noteUpdatedAt: now,
          items: nextHyCache[n.id]?.items || extractHighYieldItemsForNote(n),
        };
      }
    }
    saveHighYieldCache(nextHyCache);
    set({ notes: updatedNotes, highYieldCacheByNote: nextHyCache });
    void saveNotesBatchToDB(updatedNotes.filter((n) => idSet.has(n.id)));
  },

  trashNotes: (noteIds) => {
    const idSet = new Set(noteIds);
    const now = Date.now();
    const updatedNotes = get().notes.map((n) =>
      idSet.has(n.id) ? { ...n, isTrashed: true, trashedAt: now, isPinned: false } : n
    );
    set((state) => {
      const nextTabs = (state.settings.openTabs || []).filter((t) => !idSet.has(t.noteId));
      const nextActive =
        state.activeNoteId && idSet.has(state.activeNoteId)
          ? nextTabs[0]?.noteId ?? null
          : state.activeNoteId;
      const updatedSettings = {
        ...state.settings,
        openTabs: nextTabs,
        lastOpenedNoteId: nextActive,
      };
      const nextHyCache = { ...state.highYieldCacheByNote };
      for (const id of idSet) delete nextHyCache[id];
      saveHighYieldCache(nextHyCache);
      void saveSettingsToDB(updatedSettings);
      return {
        notes: updatedNotes,
        settings: updatedSettings,
        highYieldCacheByNote: nextHyCache,
        activeNoteId: nextActive,
        splitScreenNoteId:
          state.splitScreenNoteId && idSet.has(state.splitScreenNoteId)
            ? null
            : state.splitScreenNoteId,
        lectureModeNoteId:
          state.lectureModeNoteId && idSet.has(state.lectureModeNoteId)
            ? null
            : state.lectureModeNoteId,
      };
    });
    void saveNotesBatchToDB(updatedNotes.filter((n) => idSet.has(n.id)));
  },

  restoreNotes: (noteIds) => {
    const idSet = new Set(noteIds);
    const now = Date.now();
    const updatedNotes = get().notes.map((n) =>
      idSet.has(n.id) ? { ...n, isTrashed: false, trashedAt: null, isArchived: false, updatedAt: now } : n
    );
    const nextHyCache = { ...get().highYieldCacheByNote };
    for (const n of updatedNotes) {
      if (idSet.has(n.id)) {
        nextHyCache[n.id] = {
          noteId: n.id,
          noteUpdatedAt: now,
          items: extractHighYieldItemsForNote(n),
        };
      }
    }
    saveHighYieldCache(nextHyCache);
    set({ notes: updatedNotes, highYieldCacheByNote: nextHyCache });
    void saveNotesBatchToDB(updatedNotes.filter((n) => idSet.has(n.id)));
  },

  permanentlyDeleteNotes: (noteIds) => {
    const idSet = new Set(noteIds);
    set((state) => {
      const nextTabs = (state.settings.openTabs || []).filter((t) => !idSet.has(t.noteId));
      const nextActive =
        state.activeNoteId && idSet.has(state.activeNoteId)
          ? nextTabs[0]?.noteId ?? null
          : state.activeNoteId;
      const updatedSettings = {
        ...state.settings,
        openTabs: nextTabs,
        closedTabHistory: (state.settings.closedTabHistory || []).filter((id) => !idSet.has(id)),
        lastOpenedNoteId: nextActive,
      };
      const nextHyCache = { ...state.highYieldCacheByNote };
      const nextOverrides: HighYieldOverrides = {
        noteAssignments: { ...state.highYieldOverrides.noteAssignments },
        entryEdits: { ...state.highYieldOverrides.entryEdits },
      };
      for (const id of idSet) {
        delete nextHyCache[id];
        delete nextOverrides.noteAssignments[id];
        for (const entryKey of Object.keys(nextOverrides.entryEdits)) {
          if (entryKey.startsWith(`${id}::`)) delete nextOverrides.entryEdits[entryKey];
        }
      }
      saveHighYieldCache(nextHyCache);
      saveHighYieldOverrides(nextOverrides);
      void saveSettingsToDB(updatedSettings);
      return {
        notes: state.notes.filter((n) => !idSet.has(n.id)),
        settings: updatedSettings,
        highYieldCacheByNote: nextHyCache,
        highYieldOverrides: nextOverrides,
        activeNoteId: nextActive,
        splitScreenNoteId:
          state.splitScreenNoteId && idSet.has(state.splitScreenNoteId)
            ? null
            : state.splitScreenNoteId,
        lectureModeNoteId:
          state.lectureModeNoteId && idSet.has(state.lectureModeNoteId)
            ? null
            : state.lectureModeNoteId,
      };
    });
    for (const id of noteIds) {
      void deleteNoteFromDB(id);
    }
  },

  archiveNotes: (noteIds, archived) => {
    const idSet = new Set(noteIds);
    const now = Date.now();
    const updatedNotes = get().notes.map((n) =>
      idSet.has(n.id) ? { ...n, isArchived: archived, isTrashed: false, updatedAt: now } : n
    );
    set({ notes: updatedNotes });
    void saveNotesBatchToDB(updatedNotes.filter((n) => idSet.has(n.id)));
  },

  toggleFavorite: (noteId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, { isFavorite: !existing.isFavorite });
  },

  togglePin: (noteId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, { isPinned: !existing.isPinned });
  },

  reorderNotes: (orderedIds) => {
    const rank = new Map(orderedIds.map((id, idx) => [id, idx]));
    const changed: Note[] = [];
    const nextNotes = get().notes.map((n) => {
      const r = rank.get(n.id);
      if (r !== undefined && r !== n.order) {
        const u = { ...n, order: r };
        changed.push(u);
        return u;
      }
      return n;
    });
    set({ notes: nextNotes });
    if (changed.length > 0) void saveNotesBatchToDB(changed);
  },

  addFloatingImage: (noteId, img) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {
      floatingImages: [...existing.floatingImages, img],
    });
  },

  updateFloatingImage: (noteId, imgId, patch) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {
      floatingImages: existing.floatingImages.map((img) =>
        img.id === imgId ? { ...img, ...patch } : img
      ),
    });
  },

  deleteFloatingImage: (noteId, imgId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {
      floatingImages: existing.floatingImages.filter((img) => img.id !== imgId),
    });
  },

  addFloatingTextBox: (noteId, box) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {
      floatingTextBoxes: [...(existing.floatingTextBoxes || []), box],
    });
  },

  updateFloatingTextBox: (noteId, boxId, patch) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {
      floatingTextBoxes: (existing.floatingTextBoxes || []).map((b) =>
        b.id === boxId ? { ...b, ...patch } : b
      ),
    });
  },

  deleteFloatingTextBox: (noteId, boxId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {
      floatingTextBoxes: (existing.floatingTextBoxes || []).filter((b) => b.id !== boxId),
    });
  },

  createFolder: (opts) => {
    const now = Date.now();
    const { folders } = get();
    const siblingCount = folders.filter((f) => f.parentId === (opts.parentId ?? null)).length;
    const folder: Folder = {
      id: uid('fld'),
      name: opts.name.trim() || 'New Folder',
      description: opts.description ?? '',
      parentId: opts.parentId ?? null,
      color: opts.color ?? '#2563EB',
      icon: opts.icon ?? '📁',
      order: siblingCount,
      isExpanded: true,
      createdAt: now,
      updatedAt: now,
    };
    const nextFolders = folders.map((f) =>
      f.id === opts.parentId ? { ...f, isExpanded: true } : f
    );
    set({ folders: [...nextFolders, folder] });
    void saveFolderToDB(folder);
    if (opts.parentId) {
      const parent = nextFolders.find((f) => f.id === opts.parentId);
      if (parent) void saveFolderToDB(parent);
    }
    return folder;
  },

  updateFolder: (folderId, patch) => {
    const now = Date.now();
    let updated: Folder | null = null;
    set((state) => ({
      folders: state.folders.map((f) => {
        if (f.id === folderId) {
          updated = { ...f, ...patch, updatedAt: now };
          return updated;
        }
        return f;
      }),
    }));
    if (updated) void saveFolderToDB(updated);
  },

  deleteFolder: (folderId) => {
    const { folders, notes, activeView } = get();
    // Collect folder and all descendant folder IDs
    const toDelete = new Set<string>([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        if (f.parentId && toDelete.has(f.parentId) && !toDelete.has(f.id)) {
          toDelete.add(f.id);
          added = true;
        }
      }
    }
    // Move notes inside deleted folders to unfiled (null) so notes are never lost
    const changedNotes: Note[] = [];
    const nextNotes = notes.map((n) => {
      if (n.folderId && toDelete.has(n.folderId)) {
        const u = { ...n, folderId: null };
        changedNotes.push(u);
        return u;
      }
      return n;
    });
    const nextFolders = folders.filter((f) => !toDelete.has(f.id));
    set({
      folders: nextFolders,
      notes: nextNotes,
      activeView:
        activeView.type === 'folder' && toDelete.has(activeView.folderId)
          ? { type: 'all' }
          : activeView,
    });
    for (const fid of toDelete) void deleteFolderFromDB(fid);
    if (changedNotes.length > 0) void saveNotesBatchToDB(changedNotes);
  },

  duplicateFolder: (folderId) => {
    const { folders } = get();
    const src = folders.find((f) => f.id === folderId);
    if (!src) return;
    const now = Date.now();
    const copy: Folder = {
      ...src,
      id: uid('fld'),
      name: `${src.name} (Copy)`,
      order: folders.filter((f) => f.parentId === src.parentId).length,
      createdAt: now,
      updatedAt: now,
    };
    set({ folders: [...folders, copy] });
    void saveFolderToDB(copy);
  },

  toggleFolderExpanded: (folderId) => {
    const existing = get().folders.find((f) => f.id === folderId);
    if (!existing) return;
    get().updateFolder(folderId, { isExpanded: !existing.isExpanded });
  },

  reorderFolders: (draggedId, targetId) => {
    if (draggedId === targetId) return;
    const { folders } = get();
    const dragged = folders.find((f) => f.id === draggedId);
    const target = folders.find((f) => f.id === targetId);
    if (!dragged || !target) return;

    const siblings = folders
      .filter((f) => f.parentId === target.parentId && f.id !== draggedId)
      .sort((a, b) => a.order - b.order);

    const targetIndex = siblings.findIndex((f) => f.id === targetId);
    const updatedDragged = { ...dragged, parentId: target.parentId };
    siblings.splice(targetIndex >= 0 ? targetIndex : siblings.length, 0, updatedDragged);

    const orderMap = new Map(siblings.map((f, i) => [f.id, { order: i, parentId: f.parentId }]));
    const changed: Folder[] = [];
    const nextFolders = folders.map((f) => {
      const info = orderMap.get(f.id);
      if (info) {
        const u = { ...f, order: info.order, parentId: info.parentId };
        changed.push(u);
        return u;
      }
      return f;
    });
    set({ folders: nextFolders });
    if (changed.length > 0) void saveFoldersBatchToDB(changed);
  },

  moveFolder: (folderId, newParentId) => {
    if (folderId === newParentId) return;
    const { folders } = get();
    // Prevent moving folder into its own descendant
    let cursor = newParentId;
    while (cursor) {
      if (cursor === folderId) return;
      cursor = folders.find((f) => f.id === cursor)?.parentId ?? null;
    }
    get().updateFolder(folderId, { parentId: newParentId });
  },

  addFlashcard: (card) => {
    const id = uid('fc');
    const now = Date.now();
    const { notes, folders } = get();
    const imageAssetId =
      card.imageDataUrl && card.imageDataUrl.trim()
        ? card.imageAssetId || `fc-img-${id}`
        : card.imageAssetId ?? null;

    if (imageAssetId && card.imageDataUrl) {
      void saveMediaAsset(imageAssetId, card.imageDataUrl);
    }

    const newCard = normalizeFlashcard(
      {
        ...card,
        id,
        imageAssetId,
        createdAt: now,
        updatedAt: now,
        lastReviewedAt: card.lastReviewedAt ?? null,
        repetitions: card.repetitions ?? 0,
      },
      notes,
      folders
    );
    set((state) => ({ flashcards: [newCard, ...state.flashcards] }));
    void saveFlashcardToDB(newCard);
    return newCard;
  },

  updateFlashcard: (cardId, patch) => {
    let updated: Flashcard | null = null;
    const now = Date.now();
    set((state) => ({
      flashcards: state.flashcards.map((c) => {
        if (c.id === cardId) {
          let imageAssetId = patch.imageAssetId !== undefined ? patch.imageAssetId : c.imageAssetId;
          if (patch.imageDataUrl && patch.imageDataUrl.trim()) {
            imageAssetId = imageAssetId || `fc-img-${cardId}`;
            void saveMediaAsset(imageAssetId, patch.imageDataUrl);
          } else if (patch.imageDataUrl === null || patch.imageDataUrl === '') {
            if (c.imageAssetId) void deleteMediaAsset(c.imageAssetId);
            imageAssetId = null;
          }
          updated = {
            ...c,
            ...patch,
            imageAssetId,
            // Always preserve review history unless explicitly provided
            reviewHistory: patch.reviewHistory ?? c.reviewHistory ?? [],
            updatedAt: now,
          };
          return updated;
        }
        return c;
      }),
    }));
    if (updated) void saveFlashcardToDB(updated);
  },

  deleteFlashcard: (cardId) => {
    const existing = get().flashcards.find((c) => c.id === cardId);
    if (existing?.imageAssetId) {
      void deleteMediaAsset(existing.imageAssetId);
    }
    set((state) => ({
      flashcards: state.flashcards.filter((c) => c.id !== cardId),
    }));
    void deleteFlashcardFromDB(cardId);
  },

  reviewFlashcard: (cardId, rating) => {
    let updated: Flashcard | null = null;
    set((state) => ({
      flashcards: state.flashcards.map((c) => {
        if (c.id === cardId) {
          updated = rateFlashcard(c, rating);
          return updated;
        }
        return c;
      }),
    }));
    if (updated) void saveFlashcardToDB(updated);
  },

  duplicateFlashcard: (cardId) => {
    const src = get().flashcards.find((c) => c.id === cardId);
    if (!src) return null;
    const id = uid('fc');
    const now = Date.now();
    const imageAssetId = src.imageDataUrl ? `fc-img-${id}` : null;
    if (imageAssetId && src.imageDataUrl) {
      void saveMediaAsset(imageAssetId, src.imageDataUrl);
    }
    const copy: Flashcard = {
      ...structuredClone(src),
      id,
      front: `${src.front} (Copy)`,
      imageAssetId,
      createdAt: now,
      updatedAt: now,
      lastReviewedAt: null,
      repetitions: 0,
      status: 'new',
      stability: 0,
      intervalDays: 0,
      lapses: 0,
      nextReviewAt: null,
      reviewHistory: [],
    };
    set((state) => ({ flashcards: [copy, ...state.flashcards] }));
    void saveFlashcardToDB(copy);
    return copy;
  },

  moveFlashcardCollection: (cardId, target) => {
    const existing = get().flashcards.find((c) => c.id === cardId);
    if (!existing) return;
    const preserveOrigin = target.preserveOrigin !== false;
    get().updateFlashcard(cardId, {
      notebookId: target.notebookId !== undefined ? target.notebookId : existing.notebookId,
      notebookName: target.notebookName !== undefined ? target.notebookName : existing.notebookName,
      subjectId: target.subjectId !== undefined ? target.subjectId : existing.subjectId,
      subjectName: target.subjectName !== undefined ? target.subjectName : existing.subjectName,
      topic: target.topic !== undefined ? target.topic : existing.topic,
      noteId: preserveOrigin ? existing.noteId : target.noteId ?? existing.noteId,
      noteTitle: preserveOrigin ? existing.noteTitle : target.noteTitle ?? existing.noteTitle,
      sourceNoteId: existing.sourceNoteId ?? existing.noteId,
      sourceNoteTitle: existing.sourceNoteTitle ?? existing.noteTitle,
    });
  },

  openAiAssistant: (opts) => {
    set((state) => {
      const nextContext = opts?.context !== undefined ? opts.context : state.aiActiveContext;
      let nextConvs = state.aiConversations;
      let nextActiveId = state.activeAiConversationId;
      if (!nextActiveId || !nextConvs.some((c) => c.id === nextActiveId)) {
        const now = Date.now();
        const created: AiConversation = {
          id: uid('ai'),
          title: nextContext?.noteTitle ? `Study: ${nextContext.noteTitle.slice(0, 32)}` : 'New Medical Chat',
          createdAt: now,
          updatedAt: now,
          noteId: nextContext?.noteId ?? null,
          noteTitle: nextContext?.noteTitle,
          messages: [],
        };
        nextConvs = [created, ...nextConvs];
        nextActiveId = created.id;
        persistAiConversations(nextConvs);
      }
      return {
        aiDrawerOpen: true,
        aiActiveContext: nextContext,
        aiConversations: nextConvs,
        activeAiConversationId: nextActiveId,
        aiHasApiKey: Boolean(loadSavedGeminiApiKey()),
      };
    });
  },

  closeAiAssistant: () => set({ aiDrawerOpen: false }),

  setAiActiveContext: (ctx) => set({ aiActiveContext: ctx }),

  refreshAiKeyPresence: () => set({ aiHasApiKey: Boolean(loadSavedGeminiApiKey()) }),

  updateAiPreferences: (patch) => {
    const next = { ...get().aiPrefs, ...patch };
    saveAiPreferences(next);
    set({ aiPrefs: next });
  },

  createAiConversation: (opts) => {
    const now = Date.now();
    const conv: AiConversation = {
      id: uid('ai'),
      title: opts?.title?.trim() || (opts?.noteTitle ? `Study: ${opts.noteTitle.slice(0, 32)}` : 'New Medical Chat'),
      createdAt: now,
      updatedAt: now,
      noteId: opts?.noteId ?? get().aiActiveContext?.noteId ?? null,
      noteTitle: opts?.noteTitle ?? get().aiActiveContext?.noteTitle,
      messages: [],
    };
    const next = [conv, ...get().aiConversations];
    persistAiConversations(next);
    set({ aiConversations: next, activeAiConversationId: conv.id });
    return conv;
  },

  selectAiConversation: (id) => set({ activeAiConversationId: id }),

  renameAiConversation: (id, title) => {
    const clean = title.trim();
    if (!clean) return;
    const next = get().aiConversations.map((c) =>
      c.id === id ? { ...c, title: clean, updatedAt: Date.now() } : c
    );
    persistAiConversations(next);
    set({ aiConversations: next });
  },

  deleteAiConversation: (id) => {
    const next = get().aiConversations.filter((c) => c.id !== id);
    const active =
      get().activeAiConversationId === id ? next[0]?.id ?? null : get().activeAiConversationId;
    persistAiConversations(next);
    set({ aiConversations: next, activeAiConversationId: active });
  },

  appendAiMessage: (conversationId, msg) => {
    const now = Date.now();
    const next = get().aiConversations.map((c) => {
      if (c.id !== conversationId) return c;
      const shouldAutoTitle =
        c.messages.length === 0 &&
        msg.role === 'user' &&
        msg.text.trim().length > 0 &&
        (c.title === 'New Medical Chat' || c.title.startsWith('Study:'));
      return {
        ...c,
        title: shouldAutoTitle ? msg.text.trim().slice(0, 42) : c.title,
        updatedAt: now,
        messages: [...c.messages, msg],
      };
    });
    persistAiConversations(next);
    set({ aiConversations: next });
  },

  updateAiMessage: (conversationId, messageId, patch) => {
    const now = Date.now();
    const next = get().aiConversations.map((c) =>
      c.id === conversationId
        ? {
            ...c,
            updatedAt: now,
            messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
          }
        : c
    );
    persistAiConversations(next);
    set({ aiConversations: next });
  },

  requestLiveAiContextCapture: (purpose) =>
    set((state) => ({
      captureContextRequestSignal: {
        seq: (state.captureContextRequestSignal?.seq || 0) + 1,
        purpose,
      },
    })),

  openFlashcardGenerator: (req) =>
    set((state) => ({
      flashcardGeneratorRequest: {
        ...req,
        seq: (state.flashcardGeneratorRequest?.seq || 0) + 1,
      },
    })),

  closeFlashcardGenerator: () => set({ flashcardGeneratorRequest: null }),

  insertAiResponseIntoNote: (payload) =>
    set((state) => ({
      insertAiContentSignal: {
        ...payload,
        seq: (state.insertAiContentSignal?.seq || 0) + 1,
      },
    })),

  clearInsertAiContentSignal: () => set({ insertAiContentSignal: null }),

  saveTemplate: (tpl) => {
    set((state) => {
      const exists = state.templates.some((t) => t.id === tpl.id);
      return {
        templates: exists
          ? state.templates.map((t) => (t.id === tpl.id ? tpl : t))
          : [...state.templates, tpl],
      };
    });
    void saveTemplateToDB(tpl);
  },

  deleteTemplate: (tplId) => {
    set((state) => ({
      templates: state.templates.filter((t) => t.id !== tplId),
    }));
    void deleteTemplateFromDB(tplId);
  },

  updateSettings: (patch) => {
    set((state) => {
      const next = { ...state.settings, ...patch };
      if (patch.customDictionary) {
        bilingualSpellchecker.syncCustomDictionary(next.customDictionary || []);
      }
      if (patch.ribbonHidden !== undefined) {
        saveRibbonHiddenFlag(Boolean(patch.ribbonHidden));
      }
      void saveSettingsToDB(next);
      return { settings: next };
    });
  },

  setRibbonHidden: (hidden) => {
    saveRibbonHiddenFlag(hidden);
    get().updateSettings({ ribbonHidden: hidden });
  },

  toggleRibbon: () => {
    const next = !Boolean(get().settings.ribbonHidden);
    saveRibbonHiddenFlag(next);
    get().updateSettings({ ribbonHidden: next });
  },

  updateShortcut: (shortcutId, patch) => {
    const { settings } = get();
    const shortcuts = settings.shortcuts.map((s) =>
      s.id === shortcutId ? { ...s, ...patch } : s
    );
    get().updateSettings({ shortcuts });
  },

  addShortcut: (shortcut) => {
    const { settings } = get();
    get().updateSettings({ shortcuts: [...settings.shortcuts, shortcut] });
  },

  removeShortcut: (shortcutId) => {
    const { settings } = get();
    get().updateSettings({
      shortcuts: settings.shortcuts.filter((s) => s.id !== shortcutId),
    });
  },

  restoreDefaultShortcuts: () => {
    get().updateSettings({ shortcuts: structuredClone(DEFAULT_COLOR_SHORTCUTS) });
  },

  addEditorPreset: (preset) => {
    const { settings } = get();
    const exists = settings.presets.some((p) => p.id === preset.id);
    const presets = exists
      ? settings.presets.map((p) => (p.id === preset.id ? preset : p))
      : [...settings.presets, preset];
    get().updateSettings({ presets });
  },

  deleteEditorPreset: (presetId) => {
    const { settings } = get();
    get().updateSettings({
      presets: settings.presets.filter((p) => p.id !== presetId),
    });
  },

  addCustomWord: (word) => {
    const clean = word.trim().toLowerCase();
    if (!clean) return;
    const { settings } = get();
    const current = settings.customDictionary || [];
    if (current.includes(clean)) return;
    get().updateSettings({ customDictionary: [...current, clean] });
  },

  removeCustomWord: (word) => {
    const clean = word.trim().toLowerCase();
    const { settings } = get();
    get().updateSettings({
      customDictionary: (settings.customDictionary || []).filter((w) => w !== clean),
    });
  },

  addSearchTerm: (term) => {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...get().searchHistory.filter((t) => t !== clean)].slice(0, 10);
    set({ searchHistory: next });
    void setMetaFlag('searchHistory', next);
  },

  addNoteComment: (noteId, comment) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    const item: NoteComment = {
      ...comment,
      id: uid('cmt'),
      createdAt: Date.now(),
      resolved: false,
    };
    get().updateNote(noteId, {
      comments: [item, ...(existing.comments || [])],
    });
  },

  toggleResolveNoteComment: (noteId, commentId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {
      comments: (existing.comments || []).map((c) =>
        c.id === commentId ? { ...c, resolved: !c.resolved } : c
      ),
    });
  },

  deleteNoteComment: (noteId, commentId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    get().updateNote(noteId, {
      comments: (existing.comments || []).filter((c) => c.id !== commentId),
    });
  },

  updateCommandShortcut: (id, patch) => {
    const { settings } = get();
    const list = (settings.commandShortcuts || DEFAULT_COMMAND_SHORTCUTS).map((c) =>
      c.id === id ? { ...c, ...patch } : c
    );
    get().updateSettings({ commandShortcuts: list });
  },

  restoreDefaultCommandShortcuts: () => {
    get().updateSettings({ commandShortcuts: structuredClone(DEFAULT_COMMAND_SHORTCUTS) });
  },

  rebuildHighYieldIndex: () => {
    const fresh = buildInitialHighYieldCache(get().notes, {});
    saveHighYieldCache(fresh);
    set({ highYieldCacheByNote: fresh });
  },

  assignHighYieldNoteTopic: (noteId, assignment) => {
    set((state) => {
      const prev = state.highYieldOverrides;
      const mergedNoteAssign: HighYieldNoteAssignment = {
        ...prev.noteAssignments[noteId],
        ...assignment,
      };
      if (!mergedNoteAssign.subjectName?.trim()) delete mergedNoteAssign.subjectName;
      if (!mergedNoteAssign.topicName?.trim()) delete mergedNoteAssign.topicName;

      const nextAssignments = { ...prev.noteAssignments };
      if (!mergedNoteAssign.subjectName && !mergedNoteAssign.topicName) {
        delete nextAssignments[noteId];
      } else {
        nextAssignments[noteId] = mergedNoteAssign;
      }

      const nextOverrides: HighYieldOverrides = {
        ...prev,
        noteAssignments: nextAssignments,
      };
      saveHighYieldOverrides(nextOverrides);
      return { highYieldOverrides: nextOverrides };
    });
  },

  updateHighYieldEntryOverride: (entryId, patch) => {
    set((state) => {
      const prev = state.highYieldOverrides;
      const nextEdit: HighYieldEntryOverride = {
        ...prev.entryEdits[entryId],
        ...patch,
      };
      const nextOverrides: HighYieldOverrides = {
        ...prev,
        entryEdits: {
          ...prev.entryEdits,
          [entryId]: nextEdit,
        },
      };
      saveHighYieldOverrides(nextOverrides);
      return { highYieldOverrides: nextOverrides };
    });
  },

  resetHighYieldEntryOverride: (entryId) => {
    set((state) => {
      const prev = state.highYieldOverrides;
      const nextEdits = { ...prev.entryEdits };
      delete nextEdits[entryId];
      const nextOverrides: HighYieldOverrides = {
        ...prev,
        entryEdits: nextEdits,
      };
      saveHighYieldOverrides(nextOverrides);
      return { highYieldOverrides: nextOverrides };
    });
  },

  jumpToHighYieldSource: (opts) => {
    const prevSeq = get().jumpTargetSignal?.seq || 0;
    get().openNote(opts.noteId);
    set({
      jumpTargetSignal: {
        seq: prevSeq + 1,
        noteId: opts.noteId,
        blockId: opts.blockId ?? null,
        snippet: opts.snippet,
        charOffset: opts.charOffset,
      },
    });
  },

  clearJumpTargetSignal: () => set({ jumpTargetSignal: null }),

  restoreFullWorkspace: async (payload) => {
    // Save safety snapshot before overwriting workspace
    await get().createAutoBackupNow('Pre-restore safety backup');
    const mergedSettings = { ...DEFAULT_SETTINGS, ...payload.settings };
    bilingualSpellchecker.syncCustomDictionary(mergedSettings.customDictionary || []);
    const normalizedCards = (payload.flashcards || []).map((c) =>
      normalizeFlashcard(c, payload.notes, payload.folders)
    );
    await clearAndRestoreWorkspace({ ...payload, flashcards: normalizedCards, settings: mergedSettings });
    const hyCache = buildInitialHighYieldCache(payload.notes, {});
    saveHighYieldCache(hyCache);
    set({
      notes: payload.notes,
      folders: payload.folders,
      flashcards: normalizedCards,
      templates: payload.templates,
      settings: mergedSettings,
      highYieldCacheByNote: hyCache,
      activeNoteId: payload.notes[0]?.id ?? null,
      splitScreenNoteId: null,
    });
  },

  createAutoBackupNow: async (label) => {
    const { notes, folders, flashcards, templates, settings } = get();
    const now = Date.now();
    const snapshot: WorkspaceBackupSnapshot = {
      id: uid('bak'),
      createdAt: now,
      label: label || `Auto-backup · ${new Date(now).toLocaleTimeString()}`,
      noteCount: notes.length,
      folderCount: folders.length,
      payload: {
        app: 'RemoNOTE',
        exportedAt: new Date(now).toISOString(),
        notes: structuredClone(notes),
        folders: structuredClone(folders),
        flashcards: structuredClone(flashcards),
        templates: structuredClone(templates),
        settings: structuredClone(settings),
      },
    };
    const nextBackups = await saveAutoBackupSnapshot(snapshot);
    set({ autoBackups: nextBackups });
    get().updateSettings({ lastAutoBackupAt: now });
  },

  restoreAutoBackup: async (backupId) => {
    const target = get().autoBackups.find((b) => b.id === backupId);
    if (!target) return;
    await get().restoreFullWorkspace(target.payload);
  },

  recoverFromCheckpoint: () => {
    const cp = get().recoveryCheckpoint;
    if (!cp) return;
    get().updateNote(
      cp.noteId,
      {
        title: cp.title,
        contentJSON: cp.contentJSON,
        contentText: cp.contentText,
      },
      { snapshotVersion: true }
    );
    get().openNote(cp.noteId);
    set({ recoveryCheckpoint: null });
    void clearRecoveryCheckpoint();
  },

  dismissRecoveryCheckpoint: () => {
    set({ recoveryCheckpoint: null });
    void clearRecoveryCheckpoint();
  },

  setGlobalSearchOpen: (open) => set({ globalSearchOpen: open }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setQuickCaptureOpen: (open) => set({ quickCaptureOpen: open }),
  setBacklinksPanelOpen: (open) => set({ backlinksPanelOpen: open }),
  setSettingsOpen: (open, tab) =>
    set((state) => ({
      settingsOpen: open,
      settingsTab: tab ?? state.settingsTab,
    })),
  setTocOpen: (open) => set({ tocOpen: open }),
  setDistractionFree: (df) => {
    const { settings, splitScreenNoteId, focusPrevLayout } = get();
    if (df) {
      set({
        distractionFree: true,
        focusPrevLayout: {
          sidebarCollapsed: settings.sidebarCollapsed,
          splitScreenNoteId,
        },
        splitScreenNoteId: null,
      });
    } else {
      set({
        distractionFree: false,
        splitScreenNoteId: focusPrevLayout?.splitScreenNoteId ?? null,
        focusPrevLayout: null,
      });
      if (focusPrevLayout) {
        get().updateSettings({ sidebarCollapsed: focusPrevLayout.sidebarCollapsed });
      }
    }
  },
  setLectureModeNoteId: (noteId) => set({ lectureModeNoteId: noteId }),
  startLectureNote: (opts) => {
    const { folders } = get();
    const today = new Date().toISOString().slice(0, 10);
    const fld = opts?.folderId ? folders.find((f) => f.id === opts.folderId) : null;
    const subject = opts?.subject || fld?.name || 'Medical Lecture';
    const note = get().createNote({
      folderId: opts?.folderId ?? null,
      title: opts?.title || `${subject} — ${today}`,
      subtitle: `Lecture notes · ${today}`,
      icon: '🎙️',
      tags: ['lecture', subject.toLowerCase().replace(/\s+/g, '-')],
      isUnfinished: true,
      lectureMeta: {
        isLecture: true,
        subject,
        lectureDate: today,
        questions: [],
      },
      contentJSON: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2, id: 'lec-key-points', collapsed: false },
            content: [{ type: 'text', text: `Lecture Key Points (${today})` }],
          },
          {
            type: 'bulletList',
            content: [
              { type: 'listItem', content: [{ type: 'paragraph' }] },
            ],
          },
        ],
      },
    });
    set({ lectureModeNoteId: note.id });
    return note;
  },
  setFormatPainterStyle: (style) => set({ formatPainterStyle: style }),
  triggerEditorAction: (action) =>
    set((state) => ({
      editorActionSignal: {
        seq: (state.editorActionSignal?.seq || 0) + 1,
        action,
      },
    })),
}));
