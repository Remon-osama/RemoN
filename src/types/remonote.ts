export type ThemeMode = 'light' | 'dark' | 'system';

export type PageWidthMode = 'narrow' | 'centered' | 'wide' | 'full';

export type FolderViewMode = 'list' | 'grid' | 'compact';

export type SortField = 'updatedAt' | 'createdAt' | 'title' | 'order';

export type CalloutType =
  | 'important'
  | 'clinical-pearl'
  | 'exam-tip'
  | 'remember'
  | 'warning'
  | 'ddx'
  | 'pathophys'
  | 'moa';

export interface SpacingConfig {
  lineHeight: number;      // e.g. 1.15 - 2.2
  spaceBefore: number;     // px before paragraph
  spaceAfter: number;      // px after paragraph
  headingGap: number;      // px gap around headings
  listGap: number;         // px between list items
  textIndent: number;      // px first-line indent
  pageMarginX: number;     // px left/right paper padding
  pageMarginY: number;     // px top/bottom paper padding
}

export interface EditorPreset {
  id: string;
  name: string;
  description: string;
  fontFamily: string;
  fontSize: number;
  pageWidth: PageWidthMode;
  spacing: SpacingConfig;
}

export interface KeyCombo {
  code: string;     // e.g. 'KeyQ', 'Digit1'
  key: string;      // display label e.g. 'Q', '1'
  alt: boolean;
  ctrl: boolean;
  shift: boolean;
  meta: boolean;
}

export interface ColorShortcut {
  id: string;
  type: 'text' | 'highlight';
  label: string;
  color: string;        // hex or 'inherit' for default text color
  keyCombo: KeyCombo;
}

export interface ImageAnnotation {
  id: string;
  type: 'arrow' | 'circle' | 'rect' | 'freehand' | 'text';
  color: string;
  strokeWidth: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  points?: Array<{ x: number; y: number }>;
  text?: string;
}

export interface CropRect {
  x: number; // 0..100 %
  y: number; // 0..100 %
  w: number; // 0..100 %
  h: number; // 0..100 %
}

export interface FloatingImage {
  id: string;
  src: string;
  x: number;          // px relative to paper container
  y: number;          // px relative to paper container
  width: number;      // px
  height: number;     // px
  rotation: number;   // degrees
  opacity: number;    // 0.1..1
  zIndex: number;
  locked: boolean;
  borderStyle: 'none' | 'subtle' | 'solid' | 'dashed';
  shadowStyle: 'none' | 'soft' | 'elevated';
  caption: string;
  ocrText: string;
  wrapText: boolean;
  wrapMode?: 'auto' | 'top-bottom' | 'none';
  cropRect?: CropRect;
  annotations: ImageAnnotation[];
}

export interface FloatingTextBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  textColor: string;
  bgColor: string;
  borderStyle: 'none' | 'subtle' | 'dashed';
  zIndex: number;
  locked: boolean;
}

export interface NoteVersion {
  id: string;
  savedAt: number;
  title: string;
  contentJSON: Record<string, unknown>;
  floatingImages: FloatingImage[];
}

export interface NoteComment {
  id: string;
  quote: string;
  text: string;
  createdAt: number;
  resolved: boolean;
}

export interface LectureQuestion {
  id: string;
  text: string;
  resolved: boolean;
}

export interface LectureMeta {
  isLecture: boolean;
  subject: string;
  lectureDate: string;
  questions: LectureQuestion[];
}

export interface NotePageLayout {
  orientation: 'portrait' | 'landscape';
  columns: 1 | 2 | 3 | 4;
  columnGap: number;
  columnWidths?: number[];
}

export interface Note {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  folderId: string | null;
  tags: string[];
  isFavorite: boolean;
  isPinned: boolean;
  isArchived: boolean;
  isTrashed: boolean;
  trashedAt: number | null;
  isHighYield?: boolean;
  isUnfinished?: boolean;
  comments?: NoteComment[];
  lectureMeta?: LectureMeta;
  contentJSON: Record<string, unknown>;
  initialHTML?: string;
  contentText: string;
  floatingImages: FloatingImage[];
  floatingTextBoxes?: FloatingTextBox[];
  spacing: SpacingConfig;
  fontFamily: string;
  fontSize: number;
  pageWidth: PageWidthMode;
  pageLayout?: NotePageLayout;
  zoomLevel?: number;
  customBg: string | null;
  order: number;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
  versions: NoteVersion[];
}

export interface Folder {
  id: string;
  name: string;
  description: string;
  parentId: string | null;
  color: string;
  icon: string;
  order: number;
  isExpanded: boolean;
  createdAt: number;
  updatedAt: number;
}

export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardReviewEvent {
  reviewedAt: number;
  rating: FlashcardRating;
  intervalDays: number;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  tags: string[];
  noteId: string | null;
  noteTitle: string;
  createdAt: number;
  lastReviewedAt: number | null;
  repetitions: number;
  // Extended medical study & FSRS scheduling metadata
  updatedAt?: number;
  clinicalVignette?: string;
  explanation?: string;
  noteBasis?: 'from-notes' | 'mixed' | 'additional-context';
  additionalContextNote?: string;
  sourceNoteId?: string | null;
  sourceNoteTitle?: string;
  sourceBlockId?: string | null;
  notebookId?: string | null;
  notebookName?: string;
  subjectId?: string | null;
  subjectName?: string;
  topic?: string;
  status?: 'new' | 'learning' | 'review' | 'mastered';
  stability?: number;
  difficulty?: number;
  intervalDays?: number;
  lapses?: number;
  nextReviewAt?: number | null;
  reviewHistory?: FlashcardReviewEvent[];
  isImportant?: boolean;
  isDifficult?: boolean;
  isAiGenerated?: boolean;
  // Multimodal image flashcard fields (stored in IndexedDB mediaAssets when oversized)
  imageAssetId?: string | null;
  imageDataUrl?: string | null;
  imageSide?: 'front' | 'back' | 'both';
  imageAnnotations?: ImageAnnotation[];
  imageCropRect?: CropRect;
  imageCaption?: string;
}

export interface MedicalTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  isBuiltIn: boolean;
  contentJSON: Record<string, unknown>;
}

export interface PdfExportOptions {
  pageSize: 'A4' | 'Letter';
  orientation: 'portrait' | 'landscape';
  marginMm: number;
  includeHeader: boolean;
  includeFooter: boolean;
  includePageNumbers: boolean;
}

export interface ToolbarVisibility {
  formatting: boolean;
  colorStatus: boolean;
  alignment: boolean;
  lists: boolean;
  insert: boolean;
  medical: boolean;
  spacing: boolean;
  exportActions: boolean;
}

export interface NoteTab {
  noteId: string;
  isPinned: boolean;
}

export type HighYieldMarkKind = 'highlight' | 'color' | 'both';

export interface HighYieldRawItem {
  id: string; // stable id: `${noteId}::${blockId}::${sentenceIndex}`
  noteId: string;
  blockId: string;
  sentenceIndex: number;
  charOffset: number;
  markedText: string;
  fullText: string;
  headingPath: string[]; // nearest H1..H6 headings above block
  listParentText: string | null;
  calloutTitle: string | null;
  markKind: HighYieldMarkKind;
  highlightColor: string | null;
  textColor: string | null;
  orderInNote: number;
}

export interface HighYieldNoteCache {
  noteId: string;
  noteUpdatedAt: number;
  items: HighYieldRawItem[];
}

export interface HighYieldBulletNode {
  id: string;
  text: string;
  rawText: string;
  matchedTerm: string | null;
  sourceNoteId: string;
  sourceNoteTitle: string;
  sourceNoteIcon: string;
  sourceBlockId: string;
  charOffset: number;
  markKind: HighYieldMarkKind;
  highlightColor: string | null;
  textColor: string | null;
  isEdited: boolean;
  sourceUpdated: boolean;
  children: HighYieldBulletNode[];
}

export interface HighYieldSubtopicGroup {
  id: string;
  title: string;
  bullets: HighYieldBulletNode[];
}

export interface HighYieldTopicGroup {
  id: string;
  title: string;
  sourceNoteIds: string[];
  folderLabel: string | null;
  isManualTopic: boolean;
  entryCount: number;
  subtopics: HighYieldSubtopicGroup[];
}

export interface HighYieldSubjectGroup {
  id: string;
  name: string;
  icon: string;
  color: string;
  entryCount: number;
  topics: HighYieldTopicGroup[];
}

export interface HighYieldNoteAssignment {
  subjectName?: string;
  topicName?: string;
}

export interface HighYieldEntryOverride {
  customText?: string;
  sourceTextSnapshot?: string;
  customSubtopic?: string;
  hidden?: boolean;
}

export interface HighYieldOverrides {
  noteAssignments: Record<string, HighYieldNoteAssignment>;
  entryEdits: Record<string, HighYieldEntryOverride>;
}

export type CommandActionId =
  | 'commandPalette'
  | 'quickCapture'
  | 'focusMode'
  | 'lectureMode'
  | 'knowledgeGraph'
  | 'reopenClosedTab'
  | 'toggleRibbon'
  | 'openAiAssistant'
  | 'generateFlashcard';

export interface CommandShortcut {
  id: CommandActionId;
  label: string;
  keyCombo: KeyCombo;
}

export interface CopiedFormatStyle {
  color: string | null;
  highlight: string | null;
  fontSize: string | null;
  fontFamily: string | null;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  textAlign: string | null;
  headingLevel: number | null;
  spacing?: SpacingConfig;
}

export interface WorkspaceBackupSnapshot {
  id: string;
  createdAt: number;
  label: string;
  noteCount: number;
  folderCount: number;
  payload: {
    app: string;
    exportedAt: string;
    notes: Note[];
    folders: Folder[];
    flashcards: Flashcard[];
    templates: MedicalTemplate[];
    settings: AppSettings;
  };
}

export interface AppSettings {
  id: 'singleton';
  language: 'en' | 'es' | 'pt' | 'fr';
  theme: ThemeMode;
  accentColor: string;
  editorBgLight: string;
  editorBgDark: string;
  defaultFontFamily: string;
  defaultFontSize: number;
  defaultPageWidth: PageWidthMode;
  defaultSpacing: SpacingConfig;
  defaultTemplateId: string | null;
  sidebarCollapsed: boolean;
  ribbonHidden?: boolean;
  toolbarVisibility: ToolbarVisibility;
  shortcuts: ColorShortcut[];
  commandShortcuts: CommandShortcut[];
  presets: EditorPreset[];
  pdfOptions: PdfExportOptions;
  lastOpenedNoteId: string | null;
  openTabs: NoteTab[];
  closedTabHistory: string[];
  autoBackupIntervalMinutes: number;
  lastAutoBackupAt: number | null;
  spellcheckEnabled: boolean;
  spellcheckLanguages: ('en' | 'es')[];
  customDictionary: string[];
  recentTableColors?: string[];
  dailyFlashcardGoal?: number;
}

export type ActiveWorkspaceView =
  | { type: 'home' }
  | { type: 'all' }
  | { type: 'favorites' }
  | { type: 'recent-opened' }
  | { type: 'recent-edited' }
  | { type: 'folder'; folderId: string }
  | { type: 'tag'; tag: string }
  | { type: 'high-yield'; subject?: string }
  | { type: 'graph' }
  | { type: 'archived' }
  | { type: 'trash' }
  | { type: 'flashcards' };

// =========================================================
// Gemini AI Assistant & AI Flashcard Generation Types
// =========================================================

export type AiContextScope = 'selection' | 'section' | 'note' | 'subject' | 'none';

export interface AiImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  assetId?: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  attachments?: AiImageAttachment[];
  contextLabel?: string;
  error?: string;
}

export interface AiConversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  noteId?: string | null;
  noteTitle?: string;
  messages: AiChatMessage[];
}

export interface AiPreferences {
  model: string;
  proxyUrl: string;
  includeNoteContextByDefault: boolean;
  defaultContextScope: AiContextScope;
}

export interface NoteAiContextPayload {
  noteId: string;
  noteTitle: string;
  notebookId: string | null;
  notebookName: string;
  subjectId: string | null;
  subjectName: string;
  topic: string;
  folderName: string;
  headingPath: string[];
  selectedText: string;
  surroundingText: string;
  sectionText: string;
  fullNoteText: string;
  tablesText: string;
  highYieldPoints: string[];
  subjectNotesSummary: string;
  sourceBlockId?: string | null;
  selectedImage?: {
    id: string;
    src: string;
    caption: string;
    ocrText: string;
    annotations: ImageAnnotation[];
    cropRect?: CropRect;
  } | null;
  hasSelectionRange: boolean;
  capturedAt: number;
}

export interface FlashcardDraftPreview {
  front: string;
  back: string;
  clinicalVignette?: string;
  explanation?: string;
  noteBasis: 'from-notes' | 'mixed' | 'additional-context';
  additionalContextNote?: string;
  topic: string;
  tags: string[];
  imageAssetId?: string | null;
  imageDataUrl?: string | null;
  imageSide?: 'front' | 'back' | 'both';
  imageAnnotations?: ImageAnnotation[];
  imageCropRect?: CropRect;
  imageCaption?: string;
}

export interface FlashcardGeneratorRequest {
  seq: number;
  mode: 'text' | 'image' | 'empty-guide';
  context: NoteAiContextPayload | null;
  initialPrompt?: string;
  highYieldBulletText?: string;
}

export interface InsertAiContentPayload {
  seq: number;
  targetNoteId: string;
  mode: 'append' | 'cursor' | 'replace-selection' | 'new-section';
  markdown: string;
  sectionTitle?: string;
}
