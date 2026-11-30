import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { Table } from '@tiptap/extension-table';
import { TaskItem } from '@tiptap/extension-task-item';
import { TaskList } from '@tiptap/extension-task-list';
import TextAlign from '@tiptap/extension-text-align';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Check,
  CheckCircle2,
  ChevronsDownUp,
  ChevronsUpDown,
  Columns2,
  Eye,
  FilePlus2,
  FileText,
  Globe,
  Layers,
  Link2,
  ListTree,
  Maximize,
  MessageSquare,
  Minimize2,
  Network,
  PanelLeftOpen,
  PanelTopOpen,
  Printer,
  Search,
  SpellCheck2,
  Trash2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PAGE_LAYOUT } from '../data/seedData';
import { LANGUAGE_LABELS, useTranslations, type AppLanguage } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type {
  CopiedFormatStyle,
  FloatingImage,
  FloatingTextBox,
  MedicalTemplate,
  Note,
} from '../types/remonote';
import {
  getBacklinksForNote,
  getRelatedNotes,
  resolveWikiLinkTarget,
} from '../utils/backlinks';
import { cleanExternalHTML, isMessyExternalHTML } from '../utils/clipboardCleaner';
import { exportNoteToPDF } from '../utils/exportImport';
import {
  eventMatchesCombo,
  formatKeyCombo,
  SECONDARY_HIGHLIGHT_COMBO,
  SECONDARY_TEXT_COLOR_COMBO,
} from '../utils/shortcuts';
import {
  bilingualSpellchecker,
  type SpellLang,
  type SpellSuggestionItem,
} from '../utils/spellchecker';
import {
  computeImageWrapLayout,
  type EditorFlowBox,
  type TitleBox,
} from '../utils/imageTextWrap';
import { markdownToTipTapHtml } from '../utils/markdownRichText';
import { extractEditorAiContext } from '../utils/noteContextExtractor';
import { BlockHandleOverlay } from '../editor/BlockHandleOverlay';
import { BlockIdExtension } from '../editor/extensions/BlockIdExtension';
import { CalloutExtension } from '../editor/extensions/CalloutExtension';
import { CollapsibleHeading } from '../editor/extensions/CollapsibleHeading';
import {
  ColumnBreakExtension,
  ColumnPaneExtension,
  ColumnSectionExtension,
} from '../editor/extensions/ColumnLayoutExtension';
import {
  BlockFontScaleExtension,
  CustomTableCell,
  CustomTableHeader,
  CustomTableRow,
} from '../editor/extensions/FontSizeAndTableExtensions';
import { MathBlockExtension } from '../editor/extensions/MathExtension';
import { SpellcheckExtension } from '../editor/extensions/SpellcheckExtension';
import { WikiLinkExtension } from '../editor/extensions/WikiLinkExtension';
import { SlashCommandMenu } from '../editor/SlashCommandMenu';
import { FloatingImageLayer } from './FloatingImageLayer';
import { FloatingSelectionToolbar } from './FloatingSelectionToolbar';
import { FloatingTextLayer } from './FloatingTextLayer';
import { ImageAnnotatorModal } from './ImageAnnotatorModal';
import { LectureModeBar } from './LectureModeBar';
import {
  ConvertTextToTableModal,
  EquationModal,
  TemplatePickerModal,
  VersionHistoryModal,
} from './MedicalToolkitModals';
import { PageZoomControls } from './PageZoomControls';
import { TopToolbar } from './TopToolbar';

const CustomHighlight = Highlight.extend({
  addAttributes() {
    if (!this.options.multicolor) return {};
    return {
      color: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute('data-color') || element.style.backgroundColor || null,
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.color || typeof attributes.color !== 'string') return {};
          if (/[;{}]/.test(attributes.color)) return {};
          return {
            'data-color': attributes.color,
            style: `background-color: ${attributes.color}`,
          };
        },
      },
    };
  },
});

interface TocItem {
  id: string;
  level: number;
  text: string;
  pos: number;
  collapsed: boolean;
}

export const NoteEditorCanvas: React.FC<{
  note: Note;
  pane?: 'primary' | 'secondary';
}> = ({ note, pane = 'primary' }) => {
  const {
    notes,
    folders,
    settings,
    tocOpen,
    setTocOpen,
    backlinksPanelOpen,
    setBacklinksPanelOpen,
    focusedPane,
    setFocusedPane,
    closeSplitScreen,
    openNote,
    openInSplitScreen,
    createNote,
    updateNote,
    addFloatingImage,
    updateFloatingImage,
    deleteFloatingImage,
    addFloatingTextBox,
    updateFloatingTextBox,
    deleteFloatingTextBox,
    restoreNoteVersion,
    saveManualSnapshot,
    addFlashcard,
    updateSettings,
    addCustomWord,
    addNoteComment,
    toggleResolveNoteComment,
    deleteNoteComment,
    formatPainterStyle,
    setFormatPainterStyle,
    lectureModeNoteId,
    setLectureModeNoteId,
    distractionFree,
    setDistractionFree,
    editorActionSignal,
    toggleRibbon,
    jumpTargetSignal,
    clearJumpTargetSignal,
    highYieldCacheByNote,
    openAiAssistant,
    openFlashcardGenerator,
    captureContextRequestSignal,
    insertAiContentSignal,
    clearInsertAiContentSignal,
  } = useAppStore();

  const t = useTranslations(settings.language);

  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [selectedTextBoxId, setSelectedTextBoxId] = useState<string | null>(null);
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewedInSession, setReviewedInSession] = useState(false);
  const [annotatingImage, setAnnotatingImage] = useState<FloatingImage | null>(null);
  const [activeTextColor, setActiveTextColor] = useState<string | null>(null);
  const [activeHighlightColor, setActiveHighlightColor] = useState<string | null>(null);

  const [slashState, setSlashState] = useState<{
    open: boolean;
    query: string;
    position: { top: number; left: number };
  }>({ open: false, query: '', position: { top: 0, left: 0 } });

  // WikiLink [[ autocomplete state
  const [wikiState, setWikiState] = useState<{
    open: boolean;
    query: string;
    from: number;
    to: number;
    position: { top: number; left: number };
    selectedIdx: number;
  }>({ open: false, query: '', from: 0, to: 0, position: { top: 0, left: 0 }, selectedIdx: 0 });

  // Messy external HTML paste cleaner prompt
  const [pasteCleanerPrompt, setPasteCleanerPrompt] = useState<{
    rawHtml: string;
    plainText: string;
    from: number;
    to: number;
  } | null>(null);

  const [rightTab, setRightTab] = useState<'links' | 'comments'>('links');

  const [equationOpen, setEquationOpen] = useState(false);
  const [convertTableOpen, setConvertTableOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // In-doc search
  const [docSearchOpen, setDocSearchOpen] = useState(false);
  const [docSearchQuery, setDocSearchQuery] = useState('');

  // Flashcard quick-create modal
  const [flashcardDraft, setFlashcardDraft] = useState<{
    front: string;
    back: string;
  } | null>(null);

  // Bilingual word corrector state
  const [spellErrorCount, setSpellErrorCount] = useState(0);
  const [spellPopover, setSpellPopover] = useState<{
    word: string;
    lang: SpellLang;
    from: number;
    to: number;
    boxId?: string;
    boxStart?: number;
    boxEnd?: number;
    x: number;
    y: number;
    suggestions: SpellSuggestionItem[];
  } | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const editorFlowRef = useRef<HTMLDivElement>(null);
  const titleWrapRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [flowMetrics, setFlowMetrics] = useState<{
    editorBox: EditorFlowBox;
    titleBox: TitleBox | null;
  }>({
    editorBox: { left: 48, top: 88, width: 720 },
    titleBox: null,
  });
  const wikiOpenRef = useRef(false);
  wikiOpenRef.current = wikiState.open;
  const slashOpenRef = useRef(false);
  slashOpenRef.current = slashState.open;

  const activeTextColorRef = useRef<string | null>(null);
  const activeHighlightRef = useRef<string | null>(null);
  const lastTextColorRef = useRef<string>(
    settings.shortcuts.find((s) => s.type === 'text' && s.color !== 'inherit')?.color || '#2563EB'
  );
  const lastHighlightColorRef = useRef<string>(
    settings.shortcuts.find((s) => s.type === 'highlight')?.color || '#FEF08A'
  );
  const placeholderRef = useRef<string>(t.editorPlaceholder);
  const spellCountCallbackRef = useRef<(c: number) => void>(() => {});
  activeTextColorRef.current = activeTextColor;
  activeHighlightRef.current = activeHighlightColor;
  if (activeTextColor) lastTextColorRef.current = activeTextColor;
  if (activeHighlightColor) lastHighlightColorRef.current = activeHighlightColor;
  placeholderRef.current = t.editorPlaceholder;
  spellCountCallbackRef.current = (c: number) => setSpellErrorCount(c);

  const editor = useEditor(
    {
      immediatelyRender: false,
      extensions: [
        StarterKit.configure({
          heading: false,
          link: { openOnClick: false },
          underline: {},
        }),
        BlockIdExtension,
        CollapsibleHeading,
        TextStyle,
        Color,
        FontFamily,
        FontSize,
        BlockFontScaleExtension,
        CustomHighlight.configure({ multicolor: true }),
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        Subscript,
        Superscript,
        TaskList,
        TaskItem.configure({ nested: true }),
        Table.configure({ resizable: true }),
        CustomTableRow,
        CustomTableCell,
        CustomTableHeader,
        ColumnBreakExtension,
        ColumnPaneExtension,
        ColumnSectionExtension,
        CalloutExtension,
        MathBlockExtension,
        WikiLinkExtension,
        SpellcheckExtension.configure({
          enabled: settings.spellcheckEnabled && !reviewMode,
          enabledLangs: settings.spellcheckLanguages,
          fallbackLang: settings.language === 'es' ? 'es' : 'en',
          onErrorCountChange: (count) => {
            queueMicrotask(() => spellCountCallbackRef.current(count));
          },
        }),
        Placeholder.configure({
          placeholder: () => placeholderRef.current,
        }),
      ],
      content: note.initialHTML ? note.initialHTML : (note.contentJSON as any),
      editorProps: {
        attributes: {
          class: 'remonote-editor min-h-[260px]',
        },
        handleKeyDown: (_view, event) => {
          // Handle Tab / Shift+Tab cleanly for bullet, numbered, and checklists
          if (event.key === 'Tab' && editor) {
            if (editor.isActive('listItem')) {
              event.preventDefault();
              if (event.shiftKey) editor.commands.liftListItem('listItem');
              else editor.commands.sinkListItem('listItem');
              return true;
            }
            if (editor.isActive('taskItem')) {
              event.preventDefault();
              if (event.shiftKey) editor.commands.liftListItem('taskItem');
              else editor.commands.sinkListItem('taskItem');
              return true;
            }
          }
          // Let SlashCommandMenu or WikiLink menu handle arrow/enter/escape when open
          if (
            (slashOpenRef.current || wikiOpenRef.current) &&
            ['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(event.key)
          ) {
            return true;
          }
          return false;
        },
      },
      onUpdate: ({ editor: ed }) => {
        const json = ed.getJSON() as Record<string, unknown>;
        const text = ed.getText({ blockSeparator: ' ' });
        lastEmittedJsonRef.current = json;
        updateNote(note.id, {
          contentJSON: json,
          initialHTML: undefined,
          contentText: text,
        });

        // Detect "[[" internal WikiLink trigger
        const { from } = ed.state.selection;
        const textBefore = ed.state.doc.textBetween(Math.max(0, from - 48), from, '\n');
        const wikiMatch = /\[\[([^[\]\n]{0,40})$/.exec(textBefore);
        if (wikiMatch) {
          const coords = ed.view.coordsAtPos(from);
          setWikiState({
            open: true,
            query: wikiMatch[1] || '',
            from: from - wikiMatch[0].length,
            to: from,
            position: {
              top: Math.min(window.innerHeight - 280, coords.bottom + 6),
              left: Math.min(window.innerWidth - 310, Math.max(12, coords.left)),
            },
            selectedIdx: 0,
          });
        } else if (wikiOpenRef.current) {
          setWikiState((prev) => ({ ...prev, open: false }));
        }

        // Detect "/" slash command (only when WikiLink autocomplete is closed)
        const match = !wikiMatch ? /(?:^|\s)\/([a-zA-Z0-9-]*)$/.exec(textBefore) : null;
        if (match) {
          const coords = ed.view.coordsAtPos(from);
          setSlashState({
            open: true,
            query: match[1] || '',
            position: {
              top: Math.min(window.innerHeight - 330, coords.bottom + 6),
              left: Math.min(window.innerWidth - 310, coords.left),
            },
          });
        } else if (slashOpenRef.current) {
          setSlashState((prev) => ({ ...prev, open: false }));
        }
      },
      onSelectionUpdate: ({ editor: ed }) => {
        const attrs = ed.getAttributes('textStyle');
        const hlAttrs = ed.getAttributes('highlight');
        setActiveTextColor((attrs.color as string) || null);
        setActiveHighlightColor(
          ed.isActive('highlight') ? ((hlAttrs.color as string) || '#FEF08A') : null
        );
      },
      onTransaction: ({ editor: ed, transaction: tr }) => {
        if (!tr.docChanged && !tr.selectionSet && !tr.storedMarksSet) return;
        const attrs = ed.getAttributes('textStyle');
        const hlAttrs = ed.getAttributes('highlight');
        setActiveTextColor((attrs.color as string) || null);
        setActiveHighlightColor(
          ed.isActive('highlight') ? ((hlAttrs.color as string) || '#FEF08A') : null
        );
      },
      onFocus: () => {
        setSelectedImageId(null);
        setSelectedTextBoxId(null);
      },
    },
    [note.id]
  );

  // Sync external restore/version updates into editor if note.updatedAt jumps from version restore
  const lastEmittedJsonRef = useRef<Record<string, unknown> | null>(null);
  const lastContentRef = useRef<string>(JSON.stringify(note.contentJSON));
  useEffect(() => {
    if (!editor) return;
    if (note.contentJSON === lastEmittedJsonRef.current) return;
    const incoming = JSON.stringify(note.contentJSON);
    const current = JSON.stringify(editor.getJSON());
    if (incoming !== current && incoming !== lastContentRef.current) {
      editor.commands.setContent(note.contentJSON as any, { emitUpdate: false });
    }
    lastContentRef.current = incoming;
  }, [note.contentJSON, editor]);

  // Lock prose editor in Page Review Mode
  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!reviewMode);
    if (reviewMode) {
      setSelectedImageId(null);
      setSelectedTextBoxId(null);
      setSlashState((prev) => ({ ...prev, open: false }));
      setSpellPopover(null);
    }
  }, [editor, reviewMode]);

  // Keep Bilingual Spellcheck options & decorations synced with settings & async dict readiness
  useEffect(() => {
    if (!editor) return;
    const syncAndRefresh = () => {
      const ext = editor.extensionManager.extensions.find(
        (item) => item.name === 'bilingualSpellcheck'
      );
      if (ext) {
        ext.options.enabled = settings.spellcheckEnabled && !reviewMode;
        ext.options.enabledLangs = settings.spellcheckLanguages;
        ext.options.fallbackLang = settings.language === 'es' ? 'es' : 'en';
      }
      if (!editor.isDestroyed) {
        editor.view.dispatch(editor.state.tr.setMeta('spellcheck-refresh', true));
      }
    };

    syncAndRefresh();
    const unsubscribe = bilingualSpellchecker.subscribe(syncAndRefresh);
    return unsubscribe;
  }, [
    editor,
    settings.spellcheckEnabled,
    settings.spellcheckLanguages,
    settings.language,
    settings.customDictionary,
    reviewMode,
  ]);

  // Dismiss Word Corrector popover on outside click or Escape
  useEffect(() => {
    if (!spellPopover) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-spell-popover]') || target?.closest('.rn-spell-error')) return;
      setSpellPopover(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSpellPopover(null);
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [spellPopover]);

  const handleEditorSpellClick = (e: React.MouseEvent) => {
    // Check clicked internal [[WikiLink]] node first
    const wikiTarget = (e.target as HTMLElement | null)?.closest('.rn-wikilink') as HTMLElement | null;
    if (wikiTarget) {
      const linkedNoteId = wikiTarget.getAttribute('data-note-id') || undefined;
      const linkedLabel =
        wikiTarget.getAttribute('data-label') ||
        wikiTarget.textContent?.replace(/^\[\[|\]\]$/g, '') ||
        '';
      const resolved = resolveWikiLinkTarget({ noteId: linkedNoteId, label: linkedLabel }, notes);
      if (resolved) {
        if (e.altKey || e.shiftKey) openInSplitScreen(resolved.id);
        else openNote(resolved.id);
      } else if (linkedLabel.trim()) {
        const created = createNote({ title: linkedLabel.trim(), folderId: note.folderId });
        if (e.altKey || e.shiftKey) openInSplitScreen(created.id);
      }
      return;
    }

    if (reviewMode || !settings.spellcheckEnabled || !editor) return;
    const target = (e.target as HTMLElement | null)?.closest('.rn-spell-error') as HTMLElement | null;
    if (!target) {
      setSpellPopover(null);
      return;
    }

    const word = target.getAttribute('data-spell-word') || '';
    const lang =
      (target.getAttribute('data-spell-lang') as SpellLang) ||
      (settings.language === 'es' ? 'es' : 'en');
    const from = Number(target.getAttribute('data-spell-from'));
    const to = Number(target.getAttribute('data-spell-to'));
    if (!word || Number.isNaN(from) || Number.isNaN(to)) return;

    const rect = target.getBoundingClientRect();
    const suggestions = bilingualSpellchecker.getSuggestions(
      word,
      lang,
      settings.spellcheckLanguages,
      6
    );
    setSpellPopover({
      word,
      lang,
      from,
      to,
      x: Math.min(window.innerWidth - 270, Math.max(12, rect.left)),
      y: Math.min(window.innerHeight - 290, rect.bottom + 6),
      suggestions,
    });
  };

  const spawnFreeTextBox = (coords?: { x: number; y: number }) => {
    if (reviewMode) return;
    const boxes = note.floatingTextBoxes || [];
    const maxZ = boxes.reduce((m, b) => Math.max(m, b.zIndex), 2);
    const scrollTop = scrollRef.current?.scrollTop || 0;
    const maxW = Math.max(320, (paperRef.current?.clientWidth || 740) - 252);
    const x = coords
      ? Math.max(12, Math.min(Math.round(coords.x - 40), maxW))
      : Math.min(420 + (boxes.length % 4) * 20, maxW);
    const y = coords
      ? Math.max(24, Math.round(coords.y - 16))
      : Math.max(90, Math.round(scrollTop + 120 + (boxes.length % 5) * 28));

    const box: FloatingTextBox = {
      id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x,
      y,
      width: 240,
      height: 80,
      text: '',
      fontSize: Math.min(note.fontSize, 14),
      textColor: 'inherit',
      bgColor: 'rgba(255,255,255,0.92)',
      borderStyle: 'subtle',
      zIndex: maxZ + 1,
      locked: false,
    };
    addFloatingTextBox(note.id, box);
    setSelectedTextBoxId(box.id);
    setSelectedImageId(null);
  };

  const applyTextColor = (color: string | null) => {
    if (!editor) return;
    if (color === null) {
      setActiveTextColor(null);
      editor.chain().focus().unsetColor().run();
      return;
    }
    lastTextColorRef.current = color;
    if (editor.state.selection.empty && editor.isActive('textStyle', { color })) {
      setActiveTextColor(null);
      editor.chain().focus().unsetColor().run();
    } else {
      setActiveTextColor(color);
      editor.chain().focus().setColor(color).run();
    }
  };

  const applyHighlightColor = (color: string | null) => {
    if (!editor) return;
    if (color === null) {
      setActiveHighlightColor(null);
      editor.chain().focus().unsetHighlight().run();
      return;
    }
    lastHighlightColorRef.current = color;
    if (editor.isActive('highlight', { color })) {
      setActiveHighlightColor(null);
      editor.chain().focus().unsetHighlight().run();
    } else {
      setActiveHighlightColor(color);
      editor.chain().focus().setHighlight({ color }).run();
    }
  };

  const buildCurrentAiContext = useCallback(
    (overrideImg?: FloatingImage | null) => {
      const selImg =
        overrideImg !== undefined
          ? overrideImg
          : selectedImageId
            ? note.floatingImages.find((im) => im.id === selectedImageId) || null
            : null;
      return extractEditorAiContext({
        note,
        editor,
        folders,
        allNotes: notes,
        highYieldCacheByNote,
        selectedImage: selImg,
      });
    },
    [note, editor, folders, notes, highYieldCacheByNote, selectedImageId]
  );

  const triggerAiFlashcardFromEditor = useCallback(
    (overrideImg?: FloatingImage | null) => {
      const ctx = buildCurrentAiContext(overrideImg);
      if (ctx.selectedImage) {
        openFlashcardGenerator({ mode: 'image', context: ctx });
      } else if (ctx.selectedText.trim()) {
        openFlashcardGenerator({ mode: 'text', context: ctx });
      } else {
        openFlashcardGenerator({ mode: 'empty-guide', context: ctx });
      }
    },
    [buildCurrentAiContext, openFlashcardGenerator]
  );

  // Global capture-phase Keyboard Shortcut Listener for Text Colors & Highlights (scoped to focused pane)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const insideThisPane = Boolean(target && rootRef.current?.contains(target));
      if (!insideThisPane && focusedPane !== pane) return;

      const insideProseMirror = Boolean(target?.closest('.ProseMirror'));
      const isPlainInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') &&
        !insideProseMirror;

      if (e.key === 'f' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setDocSearchOpen(true);
        return;
      }

      // Zoom keyboard shortcuts: Ctrl/Cmd + =/+, Ctrl/Cmd + -, Ctrl/Cmd + 0
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          const cur = note.zoomLevel ?? 1;
          updateNote(note.id, { zoomLevel: Math.min(2, Math.round((cur + 0.1) * 100) / 100) });
          return;
        }
        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          const cur = note.zoomLevel ?? 1;
          updateNote(note.id, { zoomLevel: Math.max(0.25, Math.round((cur - 0.1) * 100) / 100) });
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          updateNote(note.id, { zoomLevel: 1 });
          return;
        }
      }

      if (isPlainInput || !editor || reviewMode) return;
      if (target?.closest('[role="dialog"]')) return;

      for (const cmd of settings.commandShortcuts || []) {
        if (cmd.id === 'openAiAssistant' && eventMatchesCombo(e, cmd.keyCombo)) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation?.();
          openAiAssistant({ context: buildCurrentAiContext() });
          return;
        }
        if (cmd.id === 'generateFlashcard' && eventMatchesCombo(e, cmd.keyCombo)) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation?.();
          triggerAiFlashcardFromEditor();
          return;
        }
      }

      for (const sc of settings.shortcuts) {
        if (eventMatchesCombo(e, sc.keyCombo)) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation?.();
          if (!e.repeat) {
            if (sc.type === 'text') {
              applyTextColor(sc.color === 'inherit' ? null : sc.color);
            } else {
              applyHighlightColor(sc.color);
            }
          }
          return;
        }
      }

      // Secondary quick shortcuts: Alt + H (highlight) & Alt + C (text color)
      if (eventMatchesCombo(e, SECONDARY_HIGHLIGHT_COMBO)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        if (!e.repeat) {
          applyHighlightColor(editor.isActive('highlight') ? null : lastHighlightColorRef.current);
        }
        return;
      }

      if (eventMatchesCombo(e, SECONDARY_TEXT_COLOR_COMBO)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        if (!e.repeat) {
          const hasColor = Boolean(editor.getAttributes('textStyle').color);
          applyTextColor(hasColor ? null : lastTextColorRef.current);
        }
        return;
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [
    editor,
    reviewMode,
    settings.shortcuts,
    settings.commandShortcuts,
    focusedPane,
    pane,
    note.id,
    note.zoomLevel,
    updateNote,
    openAiAssistant,
    buildCurrentAiContext,
    triggerAiFlashcardFromEditor,
  ]);

  // Listen to Command Palette Editor Action Signals (Insert Image, Table, Export PDF)
  useEffect(() => {
    if (!editorActionSignal || focusedPane !== pane) return;
    if (editorActionSignal.action === 'insertImage') {
      fileInputRef.current?.click();
    } else if (editorActionSignal.action === 'insertTable') {
      editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    } else if (editorActionSignal.action === 'exportPDF') {
      exportNoteToPDF(note, editor, settings.pdfOptions, settings.language);
    }
  }, [editorActionSignal?.seq]);

  // Listen to Live AI Context Capture requests from Sidebar / Command Palette / Global shortcut
  useEffect(() => {
    if (!captureContextRequestSignal || focusedPane !== pane) return;
    if (captureContextRequestSignal.purpose === 'ai') {
      openAiAssistant({ context: buildCurrentAiContext() });
    } else if (captureContextRequestSignal.purpose === 'flashcard') {
      triggerAiFlashcardFromEditor();
    }
  }, [captureContextRequestSignal?.seq]);

  // Listen to AI Assistant "Insert into note" signals
  useEffect(() => {
    if (!insertAiContentSignal || !editor || editor.isDestroyed) return;
    if (focusedPane !== pane) return;
    if (insertAiContentSignal.targetNoteId && insertAiContentSignal.targetNoteId !== note.id) {
      return;
    }

    const html = markdownToTipTapHtml(
      insertAiContentSignal.markdown,
      insertAiContentSignal.sectionTitle
    );
    if (html) {
      if (
        insertAiContentSignal.mode === 'cursor' ||
        insertAiContentSignal.mode === 'replace-selection'
      ) {
        editor.chain().focus().insertContent(html).run();
      } else {
        editor.chain().focus('end').insertContent(html).run();
      }
    }
    clearInsertAiContentSignal();
  }, [insertAiContentSignal?.seq]);

  // Jump-to-Source from High-Yield Notes: expand collapsed sections, scroll & flash source block
  useEffect(() => {
    if (!jumpTargetSignal || jumpTargetSignal.noteId !== note.id || !editor || editor.isDestroyed) {
      return;
    }

    editor.commands.expandAllHeadings();

    const timer = window.setTimeout(() => {
      if (!editor || editor.isDestroyed) return;
      const needle = (jumpTargetSignal.snippet || '').trim().toLowerCase().slice(0, 64);
      let foundPos: number | null = null;
      let fallbackPos: number | null = null;

      editor.state.doc.descendants((node, pos) => {
        if (foundPos !== null) return false;
        const attrs = node.attrs as Record<string, unknown> | undefined;
        if (jumpTargetSignal.blockId && attrs?.blockId === jumpTargetSignal.blockId) {
          foundPos = pos;
          return false;
        }
        if (fallbackPos === null && needle && node.isTextblock) {
          const blockText = node.textContent.toLowerCase();
          if (blockText.includes(needle)) {
            fallbackPos = pos;
          }
        }
        return true;
      });

      const targetPos = foundPos ?? fallbackPos;
      if (targetPos !== null) {
        const resolvedNode = editor.state.doc.nodeAt(targetPos);
        let focusPos = Math.min(editor.state.doc.content.size, targetPos + 1);
        if (resolvedNode && needle) {
          const idx = resolvedNode.textContent.toLowerCase().indexOf(needle.slice(0, 28));
          if (idx >= 0) {
            focusPos = Math.min(editor.state.doc.content.size, targetPos + 1 + idx);
          }
        }
        try {
          editor.chain().focus().setTextSelection(focusPos).run();
        } catch {
          // ignore selection edge
        }

        const dom = editor.view.nodeDOM(targetPos) as HTMLElement | null;
        if (dom) {
          dom.scrollIntoView({ behavior: 'smooth', block: 'center' });
          dom.classList.remove('rn-jump-flash');
          void dom.offsetWidth;
          dom.classList.add('rn-jump-flash');
          window.setTimeout(() => dom.classList.remove('rn-jump-flash'), 1900);
        }
      }

      clearJumpTargetSignal();
    }, 60);

    return () => window.clearTimeout(timer);
  }, [jumpTargetSignal?.seq, note.id, editor, clearJumpTargetSignal]);

  // Format Painter: Capture or Apply formatting
  const handleToggleFormatPainter = () => {
    if (formatPainterStyle) {
      setFormatPainterStyle(null);
      return;
    }
    if (!editor) return;
    const ts = editor.getAttributes('textStyle');
    const hl = editor.getAttributes('highlight');
    const headingAttrs = editor.getAttributes('heading');
    const alignAttrs = editor.getAttributes('heading')?.textAlign || editor.getAttributes('paragraph')?.textAlign || null;
    const style: CopiedFormatStyle = {
      color: (ts.color as string) || null,
      highlight: (hl.color as string) || null,
      fontSize: (ts.fontSize as string) || null,
      fontFamily: (ts.fontFamily as string) || null,
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      textAlign: alignAttrs,
      headingLevel: editor.isActive('heading') ? (headingAttrs.level as number) : null,
      spacing: structuredClone(note.spacing),
    };
    setFormatPainterStyle(style);
  };

  const applyFormatPainterToSelection = () => {
    if (!formatPainterStyle || !editor || reviewMode) return;
    let chain = editor.chain().focus();

    if (formatPainterStyle.headingLevel) {
      chain = chain.setHeading({ level: formatPainterStyle.headingLevel as 1 | 2 | 3 | 4 });
    } else {
      chain = chain.setParagraph();
    }

    if (formatPainterStyle.textAlign) {
      chain = chain.setTextAlign(formatPainterStyle.textAlign);
    }

    chain = formatPainterStyle.bold ? chain.setBold() : chain.unsetBold();
    chain = formatPainterStyle.italic ? chain.setItalic() : chain.unsetItalic();
    chain = formatPainterStyle.underline ? chain.setUnderline() : chain.unsetUnderline();

    if (formatPainterStyle.color) chain = chain.setColor(formatPainterStyle.color);
    else chain = chain.unsetColor();

    if (formatPainterStyle.highlight) chain = chain.setHighlight({ color: formatPainterStyle.highlight });
    else chain = chain.unsetHighlight();

    if (formatPainterStyle.fontSize) chain = chain.setFontSize(formatPainterStyle.fontSize);
    if (formatPainterStyle.fontFamily) chain = chain.setFontFamily(formatPainterStyle.fontFamily);

    chain.run();
    setFormatPainterStyle(null);
  };

  // Insert File(s) as Freely-Positioned FloatingImage(s)
  const insertImageFiles = (files: File[], dropPoint?: { x: number; y: number }) => {
    files.forEach((file, idx) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const src = String(reader.result);
        const probe = new Image();
        probe.onload = () => {
          const maxInitW = 360;
          const scale = probe.width > maxInitW ? maxInitW / probe.width : 1;
          const w = Math.max(120, Math.round(probe.width * scale));
          const h = Math.max(80, Math.round(probe.height * scale));
          const scrollTop = scrollRef.current?.scrollTop || 0;
          const x = dropPoint ? Math.max(12, dropPoint.x - w / 2) : 440 + idx * 24;
          const y = dropPoint ? Math.max(12, dropPoint.y - 20) : Math.max(40, scrollTop + 60 + idx * 24);
          const maxZ = note.floatingImages.reduce((m, i) => Math.max(m, i.zIndex), 1);

          const imgObj: FloatingImage = {
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            src,
            x: Math.round(x),
            y: Math.round(y),
            width: w,
            height: h,
            rotation: 0,
            opacity: 1,
            zIndex: maxZ + 1,
            locked: false,
            borderStyle: 'subtle',
            shadowStyle: 'soft',
            caption: '',
            ocrText: '',
            wrapText: true,
            wrapMode: 'auto',
            annotations: [],
          };
          addFloatingImage(note.id, imgObj);
          setSelectedImageId(imgObj.id);
          setSelectedTextBoxId(null);
          const active = document.activeElement as HTMLElement | null;
          if (active && active.closest('.ProseMirror')) {
            active.blur();
          }
        };
        probe.src = src;
      };
      reader.readAsDataURL(file);
    });
  };

  // Clipboard Paste Listener (Screenshots, Web Images, Plain-Text Ctrl+Shift+V, External HTML Cleaner)
  const handlePaste = (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgFiles: File[] = [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imgFiles.push(f);
      }
    }
    if (imgFiles.length > 0) {
      e.preventDefault();
      insertImageFiles(imgFiles);
      return;
    }

    const html = e.clipboardData?.getData('text/html') || '';
    const plain = e.clipboardData?.getData('text/plain') || '';
    if (html && isMessyExternalHTML(html) && editor) {
      const fromBefore = editor.state.selection.from;
      requestAnimationFrame(() => {
        if (!editor || editor.isDestroyed) return;
        const toAfter = editor.state.selection.to;
        if (toAfter > fromBefore) {
          setPasteCleanerPrompt({
            rawHtml: html,
            plainText: plain,
            from: fromBefore,
            to: toAfter,
          });
        }
      });
    }
  };

  const handlePastePlainText = async () => {
    if (!editor) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text) editor.chain().focus().insertContent(text).run();
    } catch {
      const fallback = sessionStorage.getItem('remonote-copied-block');
      if (fallback) {
        try {
          editor.chain().focus().insertContent(JSON.parse(fallback)).run();
        } catch {
          // ignore
        }
      }
    }
  };

  // Drag & Drop Image Files or Blocks (including cross-document Split-Screen drag & drop) onto Paper Canvas
  const handleDrop = (e: React.DragEvent) => {
    const blockJsonStr = e.dataTransfer?.getData('application/x-remonote-block-json');
    if (blockJsonStr && editor) {
      e.preventDefault();
      try {
        const parsedBlock = JSON.parse(blockJsonStr);
        const coordsPos = editor.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos;
        const insertPos = coordsPos ?? editor.state.doc.content.size;
        editor.chain().focus().insertContentAt(insertPos, parsedBlock).run();
      } catch {
        // fallback to plain text
      }
      return;
    }

    const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length > 0) {
      e.preventDefault();
      const rect = paperRef.current?.getBoundingClientRect();
      const currentZoom = note.zoomLevel ?? 1;
      const dropPoint = rect
        ? {
            x: (e.clientX - rect.left) / currentZoom,
            y: (e.clientY - rect.top) / currentZoom,
          }
        : undefined;
      insertImageFiles(files, dropPoint);
    }
  };

  // WikiLink Autocomplete Matches
  const wikiMatches = useMemo(() => {
    if (!wikiState.open) return [];
    const q = wikiState.query.trim().toLowerCase();
    return notes
      .filter((n) => !n.isTrashed && n.id !== note.id && (!q || n.title.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [wikiState.open, wikiState.query, notes, note.id]);

  const insertWikiLinkNode = (targetNoteId: string | null, label: string) => {
    if (!editor) return;
    editor
      .chain()
      .focus()
      .deleteRange({ from: wikiState.from, to: wikiState.to })
      .insertContent([
        { type: 'wikiLink', attrs: { noteId: targetNoteId, label } },
        { type: 'text', text: ' ' },
      ])
      .run();
    setWikiState((s) => ({ ...s, open: false }));
  };

  // Keyboard navigation for [[ WikiLink popover
  useEffect(() => {
    if (!wikiState.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const total = wikiMatches.length + (wikiState.query.trim() ? 1 : 0);
      if (e.key === 'Escape') {
        e.preventDefault();
        setWikiState((s) => ({ ...s, open: false }));
      } else if (e.key === 'ArrowDown' && total > 0) {
        e.preventDefault();
        setWikiState((s) => ({ ...s, selectedIdx: (s.selectedIdx + 1) % total }));
      } else if (e.key === 'ArrowUp' && total > 0) {
        e.preventDefault();
        setWikiState((s) => ({ ...s, selectedIdx: (s.selectedIdx - 1 + total) % total }));
      } else if (e.key === 'Enter' && total > 0) {
        e.preventDefault();
        if (wikiState.selectedIdx < wikiMatches.length) {
          const m = wikiMatches[wikiState.selectedIdx];
          insertWikiLinkNode(m.id, m.title);
        } else if (wikiState.query.trim()) {
          const created = createNote({
            title: wikiState.query.trim(),
            folderId: note.folderId,
            openImmediately: false,
          });
          insertWikiLinkNode(created.id, created.title);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [wikiState.open, wikiState.selectedIdx, wikiState.query, wikiMatches]);

  // Automatic Backlinks & Related Notes
  const backlinks = useMemo(() => getBacklinksForNote(note, notes), [note, notes]);
  const relatedNotes = useMemo(() => getRelatedNotes(note, notes), [note, notes]);

  // Live Table of Contents Extraction
  const tocItems: TocItem[] = useMemo(() => {
    if (!editor) return [];
    const items: TocItem[] = [];
    editor.state.doc.forEach((node, pos) => {
      if (node.type.name === 'heading') {
        items.push({
          id: (node.attrs.id as string) || `h-${pos}`,
          level: (node.attrs.level as number) || 1,
          text: node.textContent || 'Untitled Section',
          pos,
          collapsed: Boolean(node.attrs.collapsed),
        });
      }
    });
    return items;
  }, [editor, note.contentJSON]);

  // In-document Search Matches
  const docSearchMatches = useMemo(() => {
    if (!docSearchQuery.trim() || !editor) return [];
    const q = docSearchQuery.toLowerCase();
    const lines = editor.getText({ blockSeparator: '\n' }).split('\n');
    return lines.filter((l) => l.toLowerCase().includes(q)).slice(0, 12);
  }, [docSearchQuery, editor, note.contentJSON]);

  const currentFolder = folders.find((f) => f.id === note.folderId);
  const pageLayout = note.pageLayout || DEFAULT_PAGE_LAYOUT;
  const zoomLevel = Math.min(2, Math.max(0.25, note.zoomLevel ?? 1));
  const zoomRef = useRef(zoomLevel);
  zoomRef.current = zoomLevel;

  const setZoom = useCallback(
    (next: number) => {
      const clamped = Math.min(2, Math.max(0.25, Math.round(next * 100) / 100));
      updateNote(note.id, { zoomLevel: clamped });
    },
    [note.id, updateNote]
  );

  // Trackpad Pinch-to-Zoom & Ctrl/Cmd + Mouse Wheel Zoom on Document Canvas
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();

      const oldZoom = zoomRef.current;
      const factor = Math.exp(-e.deltaY * 0.004);
      const nextZoom = Math.min(2, Math.max(0.25, Math.round(oldZoom * factor * 100) / 100));
      if (nextZoom === oldZoom) return;

      const prevTop = el.scrollTop;
      const prevLeft = el.scrollLeft;
      const ratio = nextZoom / oldZoom;

      setZoom(nextZoom);
      requestAnimationFrame(() => {
        el.scrollTop = prevTop * ratio;
        el.scrollLeft = prevLeft * ratio;
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setZoom]);

  // Sync multi-column class on ProseMirror root element
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const dom = editor.view.dom as HTMLElement;
    if (pageLayout.columns > 1) {
      dom.classList.add('rn-multi-col');
    } else {
      dom.classList.remove('rn-multi-col');
    }
  }, [editor, pageLayout.columns]);

  // Measure paper & editor flow coordinates so floating images adapt text flow smoothly
  useEffect(() => {
    const paper = paperRef.current;
    const flowEl = editorFlowRef.current;
    if (!paper || !flowEl) return;

    const offsetInPaper = (el: HTMLElement) => {
      let left = 0;
      let top = 0;
      let cur: HTMLElement | null = el;
      while (cur && cur !== paper) {
        left += cur.offsetLeft;
        top += cur.offsetTop;
        cur = cur.offsetParent as HTMLElement | null;
      }
      return { left, top };
    };

    const measure = () => {
      const flowPos = offsetInPaper(flowEl);
      const nextEditorBox: EditorFlowBox = {
        left: flowPos.left,
        top: flowPos.top,
        width: flowEl.clientWidth,
      };
      const tEl = titleWrapRef.current;
      const tPos = tEl ? offsetInPaper(tEl) : null;
      const nextTitleBox: TitleBox | null =
        tEl && tPos
          ? {
              left: tPos.left,
              top: tPos.top,
              bottom: tPos.top + tEl.offsetHeight,
              width: tEl.clientWidth,
            }
          : null;

      setFlowMetrics((prev) => {
        if (
          prev.editorBox.left === nextEditorBox.left &&
          prev.editorBox.top === nextEditorBox.top &&
          prev.editorBox.width === nextEditorBox.width &&
          prev.titleBox?.left === nextTitleBox?.left &&
          prev.titleBox?.top === nextTitleBox?.top &&
          prev.titleBox?.bottom === nextTitleBox?.bottom &&
          prev.titleBox?.width === nextTitleBox?.width
        ) {
          return prev;
        }
        return { editorBox: nextEditorBox, titleBox: nextTitleBox };
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(paper);
    ro.observe(flowEl);
    if (titleWrapRef.current) ro.observe(titleWrapRef.current);
    return () => ro.disconnect();
  }, [
    note.id,
    note.pageWidth,
    note.spacing.pageMarginX,
    note.spacing.pageMarginY,
    pageLayout.orientation,
    pageLayout.columns,
    docSearchOpen,
    reviewMode,
  ]);

  const wrapLayout = useMemo(() => {
    if (pageLayout.columns > 1) {
      return { spacers: [], titlePaddingLeft: 0, titlePaddingRight: 0 };
    }
    return computeImageWrapLayout(
      note.floatingImages,
      flowMetrics.editorBox,
      flowMetrics.titleBox
    );
  }, [note.floatingImages, flowMetrics, pageLayout.columns]);

  // Close slash/wiki menus on outside click
  useEffect(() => {
    if (!slashState.open && !wikiState.open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-floating-menu]')) return;
      setSlashState((s) => ({ ...s, open: false }));
      setWikiState((s) => ({ ...s, open: false }));
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, [slashState.open, wikiState.open]);

  const handleFitPage = () => {
    const container = scrollRef.current;
    const paper = paperRef.current;
    if (!container || !paper) return;
    const basePaperW = paper.offsetWidth || 816;
    const available = Math.max(240, container.clientWidth - 48);
    const fit = Math.min(2, Math.max(0.25, Math.floor((available / basePaperW) * 100) / 100));
    setZoom(fit);
  };

  const widthClass =
    pageLayout.orientation === 'landscape'
      ? note.pageWidth === 'full'
        ? 'max-w-none'
        : 'w-full max-w-[1080px]'
      : note.pageWidth === 'narrow'
        ? 'w-full max-w-2xl'
        : note.pageWidth === 'centered'
          ? 'w-full max-w-[816px]'
          : note.pageWidth === 'wide'
            ? 'w-full max-w-5xl'
            : 'w-full max-w-none';

  const isDarkTheme = document.documentElement.classList.contains('dark');
  const paperBg = note.customBg || (isDarkTheme ? settings.editorBgDark : settings.editorBgLight);

  const editorCssVars = {
    '--rn-line-height': String(note.spacing.lineHeight),
    '--rn-p-before': `${note.spacing.spaceBefore}px`,
    '--rn-p-after': `${note.spacing.spaceAfter}px`,
    '--rn-h-gap': `${note.spacing.headingGap}px`,
    '--rn-list-gap': `${note.spacing.listGap}px`,
    '--rn-p-indent': `${note.spacing.textIndent}px`,
    '--rn-font-size': `${note.fontSize}px`,
    '--rn-font-size-num': String(note.fontSize),
    '--rn-editor-font': note.fontFamily,
    '--rn-col-count': String(pageLayout.columns),
    '--rn-col-gap': `${pageLayout.columnGap}px`,
  } as React.CSSProperties;

  const handleInsertTemplate = (tpl: MedicalTemplate) => {
    if (!editor) return;
    const content = (tpl.contentJSON as any)?.content;
    if (Array.isArray(content)) {
      editor.chain().focus().insertContent(content).run();
    }
  };

  const handleCreateFlashcardFromSelection = () => {
    const selText = editor
      ? editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ')
      : '';
    setFlashcardDraft({
      front: selText || '',
      back: '',
    });
  };

  // Compute bottom canvas clearance so floating images and free text boxes never get clipped
  const minCanvasHeight = useMemo(() => {
    const maxImgBottom = note.floatingImages.reduce(
      (max, img) => Math.max(max, img.y + img.height + 80),
      680
    );
    const maxBoxBottom = (note.floatingTextBoxes || []).reduce(
      (max, box) => Math.max(max, box.y + box.height + 90),
      680
    );
    return Math.max(maxImgBottom, maxBoxBottom, pageLayout.orientation === 'landscape' ? 620 : 880);
  }, [note.floatingImages, note.floatingTextBoxes, pageLayout.orientation]);

  const isLectureActive = (lectureModeNoteId === note.id || Boolean(note.lectureMeta?.isLecture)) && !reviewMode;

  return (
    <div
      ref={rootRef}
      onFocusCapture={() => setFocusedPane(pane)}
      onMouseDownCapture={() => setFocusedPane(pane)}
      className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative"
    >
      {!settings.ribbonHidden && (
        <TopToolbar
          editor={editor}
          note={note}
          activeTextColor={activeTextColor}
          activeHighlightColor={activeHighlightColor}
          onApplyTextColor={applyTextColor}
          onApplyHighlightColor={applyHighlightColor}
          onInsertImageClick={() => fileInputRef.current?.click()}
          onInsertTextBoxClick={() => spawnFreeTextBox()}
          reviewMode={reviewMode}
          onToggleReviewMode={() => setReviewMode((v) => !v)}
          onOpenEquationModal={() => setEquationOpen(true)}
          onOpenConvertTableModal={() => setConvertTableOpen(true)}
          onOpenTemplatesModal={() => setTemplatesOpen(true)}
          onOpenVersionHistory={() => setHistoryOpen(true)}
          onCreateFlashcardFromSelection={handleCreateFlashcardFromSelection}
          onToggleDocSearch={() => setDocSearchOpen((v) => !v)}
          spellErrorCount={spellErrorCount}
          onToggleFormatPainter={handleToggleFormatPainter}
          formatPainterActive={Boolean(formatPainterStyle)}
          onToggleLectureMode={() => {
            if (isLectureActive) {
              setLectureModeNoteId(null);
              if (note.lectureMeta?.isLecture) {
                updateNote(note.id, { lectureMeta: { ...note.lectureMeta, isLecture: false } });
              }
            } else {
              setLectureModeNoteId(note.id);
              updateNote(note.id, {
                lectureMeta: note.lectureMeta
                  ? { ...note.lectureMeta, isLecture: true }
                  : {
                      isLecture: true,
                      subject: currentFolder?.name || 'Medical Lecture',
                      lectureDate: new Date().toISOString().slice(0, 10),
                      questions: [],
                    },
              });
            }
          }}
          lectureModeActive={isLectureActive}
          onPastePlainText={() => void handlePastePlainText()}
        />
      )}

      {/* Discreet edge controls when Ribbon is hidden */}
      {settings.ribbonHidden && !reviewMode && (
        <>
          {settings.sidebarCollapsed && !distractionFree && pane === 'primary' && (
            <button
              type="button"
              onClick={() => updateSettings({ sidebarCollapsed: false })}
              className="no-print absolute left-3 top-2.5 z-30 p-1.5 rounded-lg border border-neutral-200/80 dark:border-neutral-700/80 bg-white/85 dark:bg-[#1E2128]/85 backdrop-blur-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 shadow-xs transition-colors"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
            </button>
          )}
          {pane === 'primary' && (
            <button
              type="button"
              onClick={toggleRibbon}
              className="no-print absolute right-4 top-2.5 z-30 px-2.5 py-1 rounded-lg border border-neutral-200/80 dark:border-neutral-700/80 bg-white/85 dark:bg-[#1E2128]/85 backdrop-blur-xs text-[11px] font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 shadow-xs flex items-center gap-1.5 transition-colors"
              title={`${t.showRibbon} (${(() => {
                const cmd = settings.commandShortcuts?.find((c) => c.id === 'toggleRibbon');
                return cmd ? formatKeyCombo(cmd.keyCombo) : 'Ctrl+Alt+R';
              })()})`}
            >
              <PanelTopOpen className="w-3.5 h-3.5" />
              <span>{t.showRibbon}</span>
            </button>
          )}
        </>
      )}

      {isLectureActive && (
        <LectureModeBar
          note={note}
          editor={editor}
          onExitLectureMode={() => {
            setLectureModeNoteId(null);
            if (note.lectureMeta) {
              updateNote(note.id, { lectureMeta: { ...note.lectureMeta, isLecture: false } });
            }
          }}
        />
      )}

      {/* Format Painter Armed Notice */}
      {formatPainterStyle && (
        <div className="no-print px-4 py-1.5 border-b border-blue-200 dark:border-blue-900 bg-blue-50/90 dark:bg-blue-950/40 flex items-center justify-between text-xs text-blue-800 dark:text-blue-200">
          <span>
            Format Painter active — select or click target text inside the page to apply formatting.
          </span>
          <button
            type="button"
            onClick={() => setFormatPainterStyle(null)}
            className="text-[11px] font-medium underline"
          >
            Cancel
          </button>
        </div>
      )}

      {/* External HTML Paste Cleaner Banner */}
      {pasteCleanerPrompt && editor && (
        <div className="no-print px-4 py-1.5 border-b border-amber-200 dark:border-amber-900 bg-amber-50/90 dark:bg-amber-950/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <span>External formatting detected from web/PDF/Word paste. Clean bloated styles?</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const cleaned = cleanExternalHTML(pasteCleanerPrompt.rawHtml);
                editor
                  .chain()
                  .focus()
                  .deleteRange({ from: pasteCleanerPrompt.from, to: pasteCleanerPrompt.to })
                  .insertContent(cleaned)
                  .run();
                setPasteCleanerPrompt(null);
              }}
              className="px-2.5 py-0.5 rounded bg-amber-600 text-white hover:bg-amber-700 font-medium"
            >
              Clean Formatting (Keep Structure)
            </button>
            <button
              type="button"
              onClick={() => {
                editor
                  .chain()
                  .focus()
                  .deleteRange({ from: pasteCleanerPrompt.from, to: pasteCleanerPrompt.to })
                  .insertContent(pasteCleanerPrompt.plainText)
                  .run();
                setPasteCleanerPrompt(null);
              }}
              className="px-2.5 py-0.5 rounded border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50"
            >
              Plain Text
            </button>
            <button
              type="button"
              onClick={() => setPasteCleanerPrompt(null)}
              className="px-2 py-0.5 text-neutral-500 hover:text-neutral-800"
            >
              Keep as Is
            </button>
          </div>
        </div>
      )}

      {/* Focus Mode Floating Controls */}
      {distractionFree && pane === 'primary' && (
        <div className="no-print fixed right-4 bottom-4 z-40 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (!document.fullscreenElement) {
                void document.documentElement.requestFullscreen?.();
              } else {
                void document.exitFullscreen?.();
              }
            }}
            className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white/90 dark:bg-[#1E2128]/90 text-xs text-neutral-600 dark:text-neutral-300 shadow-sm hover:bg-white flex items-center gap-1"
            title="Toggle Browser Fullscreen"
          >
            <Maximize className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen?.();
              setDistractionFree(false);
            }}
            className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white/90 dark:bg-[#1E2128]/90 text-xs font-medium text-neutral-700 dark:text-neutral-200 shadow-sm hover:bg-white flex items-center gap-1.5"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>{t.exitFocusMode}</span>
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) insertImageFiles(files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Page Review Mode Bar */}
      {reviewMode && (
        <div className="no-print px-4 py-2 border-b border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                {t.pageReviewTitle}
              </span>
              <span className="text-emerald-700/80 dark:text-emerald-300/80 ml-2 hidden sm:inline">
                · {t.pageReviewSubtitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-300/70 dark:border-emerald-800 bg-white/80 dark:bg-neutral-900/70">
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              <select
                value={settings.language}
                onChange={(e) => updateSettings({ language: e.target.value as AppLanguage })}
                className="bg-transparent outline-none cursor-pointer font-medium text-neutral-800 dark:text-neutral-200"
                title={t.languageLabel}
              >
                {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((code) => (
                  <option key={code} value={code} className="bg-white dark:bg-neutral-900">
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => editor?.commands.expandAllHeadings()}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap"
            >
              <ChevronsUpDown className="w-3.5 h-3.5" /> {t.expandAll}
            </button>
            <button
              type="button"
              onClick={() => editor?.commands.collapseAllHeadings()}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap"
            >
              <ChevronsDownUp className="w-3.5 h-3.5" /> {t.collapseAll}
            </button>
            <button
              type="button"
              onClick={() => setReviewedInSession((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border flex items-center gap-1 whitespace-nowrap font-medium ${
                reviewedInSession
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {reviewedInSession ? t.reviewed : t.markReviewed}
            </button>
            <button
              type="button"
              onClick={() => exportNoteToPDF(note, editor, settings.pdfOptions, settings.language)}
              className="px-2.5 py-1 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1 whitespace-nowrap font-medium"
            >
              <Printer className="w-3.5 h-3.5" /> {t.printPdf}
            </button>
            <button
              type="button"
              onClick={() => setReviewMode(false)}
              className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium whitespace-nowrap"
            >
              {t.exitReview}
            </button>
          </div>
        </div>
      )}

      {/* Main Split: Scrollable Document Canvas + Optional Clickable Table of Contents */}
      <div className="flex-1 flex min-h-0 overflow-hidden bg-[#F4F5F7] dark:bg-[#14161A] relative">
        {/* Non-shifting Floating Status Bar for Typing Color / Highlight Mode / In-Doc Search */}
        {(activeTextColor || activeHighlightColor || docSearchOpen) && (
          <div className="no-print pointer-events-none absolute top-2.5 left-4 right-4 z-20 flex flex-wrap items-start justify-between gap-2 text-xs">
            {(activeTextColor || activeHighlightColor) ? (
              <div className="pointer-events-auto flex items-center gap-3 px-2.5 py-1 rounded-lg border border-neutral-200/90 dark:border-neutral-700/90 bg-white/95 dark:bg-[#1E2128]/95 backdrop-blur-xs shadow-sm">
                {activeTextColor && (
                  <span className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300">
                    <span>Typing Color:</span>
                    <span
                      className="w-3 h-3 rounded-full border border-neutral-300"
                      style={{ backgroundColor: activeTextColor }}
                    />
                    <button
                      type="button"
                      onClick={() => applyTextColor(null)}
                      className="text-[11px] text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    >
                      Reset
                    </button>
                  </span>
                )}
                {activeHighlightColor && (
                  <span className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300">
                    <span>Highlight Mode:</span>
                    <span
                      className="px-1.5 py-0.2 rounded text-[11px] text-neutral-900"
                      style={{ backgroundColor: activeHighlightColor }}
                    >
                      Active
                    </span>
                    <button
                      type="button"
                      onClick={() => applyHighlightColor(null)}
                      className="text-[11px] text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    >
                      Off
                    </button>
                  </span>
                )}
              </div>
            ) : (
              <div />
            )}

            {docSearchOpen && (
              <div className="pointer-events-auto flex items-center gap-2 ml-auto px-2.5 py-1 rounded-lg border border-neutral-200/90 dark:border-neutral-700/90 bg-white/95 dark:bg-[#1E2128]/95 backdrop-blur-xs shadow-sm">
                <Search className="w-3.5 h-3.5 text-neutral-400" />
                <input
                  autoFocus
                  type="text"
                  value={docSearchQuery}
                  onChange={(e) => setDocSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setDocSearchOpen(false);
                  }}
                  placeholder={t.findInDoc}
                  className="px-2 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs outline-none w-48"
                />
                <span className="text-[11px] text-neutral-400 tabular-nums">
                  {docSearchQuery ? `${docSearchMatches.length}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDocSearchOpen(false);
                    setDocSearchQuery('');
                  }}
                  className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <div
          ref={scrollRef}
          onPaste={handlePaste}
          onDragOver={(e) => {
            if (
              e.dataTransfer.types.includes('Files') ||
              e.dataTransfer.types.includes('application/x-remonote-block-json')
            ) {
              e.preventDefault();
            }
          }}
          onDrop={handleDrop}
          onClick={() => {
            setSelectedImageId(null);
            setSelectedTextBoxId(null);
          }}
          style={{ scrollbarGutter: 'stable' }}
          className={`flex-1 overflow-auto px-4 sm:px-8 py-6 ${reviewMode ? 'rn-review-mode' : ''}`}
        >
          {pane === 'secondary' && (
            <div className="no-print flex justify-end mb-2">
              <button
                type="button"
                onClick={closeSplitScreen}
                className="px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white/90 dark:bg-[#1E2128]/90 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1 text-[11px] text-neutral-600 dark:text-neutral-300 shadow-xs"
                title={t.closeSplit}
              >
                <Columns2 className="w-3 h-3" /> Close Split
              </button>
            </div>
          )}

          {/* Centered Document Paper Sheet */}
          <div className="flex justify-center min-w-full">
            <div
              ref={paperRef}
              lang={settings.language}
              spellCheck={!reviewMode && !settings.spellcheckEnabled}
              onDoubleClick={(e) => {
                if (reviewMode) return;
                const target = e.target as HTMLElement | null;
                if (target?.closest('.ProseMirror, button, input, textarea, select, a, table')) return;
                const rect = paperRef.current?.getBoundingClientRect();
                if (!rect) return;
                spawnFreeTextBox({
                  x: (e.clientX - rect.left) / zoomLevel,
                  y: (e.clientY - rect.top) / zoomLevel,
                });
              }}
              style={{
                backgroundColor: paperBg,
                paddingLeft: `${note.spacing.pageMarginX}px`,
                paddingRight: `${note.spacing.pageMarginX}px`,
                paddingTop: `${note.spacing.pageMarginY}px`,
                paddingBottom: `${Math.max(120, note.spacing.pageMarginY)}px`,
                minHeight: `${minCanvasHeight}px`,
                zoom: zoomLevel,
                ...editorCssVars,
              }}
              className={`remonote-paper-sheet relative ${widthClass} rounded-lg border border-neutral-200/80 dark:border-neutral-800 shadow-xs transition-[max-width] duration-200`}
            >
              {/* Minimal Discreet Title in Upper-Left Corner */}
              <div
                ref={titleWrapRef}
                style={{
                  paddingLeft: wrapLayout.titlePaddingLeft ? `${wrapLayout.titlePaddingLeft}px` : undefined,
                  paddingRight: wrapLayout.titlePaddingRight ? `${wrapLayout.titlePaddingRight}px` : undefined,
                }}
                className="mb-4 transition-[padding] duration-75"
              >
                <input
                  type="text"
                  readOnly={reviewMode}
                  value={note.title}
                  onChange={(e) => updateNote(note.id, { title: e.target.value })}
                  placeholder={t.untitledNote}
                  className="w-full text-lg sm:text-xl font-semibold tracking-tight bg-transparent text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-300 dark:placeholder:text-neutral-600 outline-none"
                />
              </div>

              {/* In-Document Search Match Preview */}
              {docSearchOpen && docSearchQuery && docSearchMatches.length > 0 && (
                <div className="no-print mb-4 p-3 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 text-xs space-y-1">
                  <div className="font-semibold text-amber-800 dark:text-amber-300">
                    Matching lines for &ldquo;{docSearchQuery}&rdquo;
                  </div>
                  {docSearchMatches.map((line, i) => (
                    <div key={i} className="truncate text-neutral-700 dark:text-neutral-300">
                      • {line}
                    </div>
                  ))}
                </div>
              )}

              {/* Block Handle Overlay + TipTap Rich-Text Editor */}
              <div
                className="relative"
                onClick={handleEditorSpellClick}
                onMouseUp={() => {
                  if (formatPainterStyle) applyFormatPainterToSelection();
                }}
              >
                {editor && !reviewMode && <BlockHandleOverlay editor={editor} containerRef={paperRef} />}
                <div ref={editorFlowRef} className="rn-editor-flow-root">
                  {wrapLayout.spacers.map((sp) => (
                    <div
                      key={sp.key}
                      aria-hidden="true"
                      style={{
                        float: sp.float,
                        clear: sp.clear,
                        width: sp.width,
                        height: `${sp.height}px`,
                        shapeOutside: `inset(${sp.insetTop}px 0px 0px 0px)`,
                        pointerEvents: 'none',
                        userSelect: 'none',
                      }}
                    />
                  ))}
                  <EditorContent editor={editor} />
                </div>
              </div>

              {/* OneNote-style Free-Positioning Image Canvas Layer */}
              <FloatingImageLayer
                images={note.floatingImages}
                selectedImageId={selectedImageId}
                readOnly={reviewMode}
                zoom={zoomLevel}
                onSelectImage={(id) => {
                  setSelectedImageId(id);
                  if (id) setSelectedTextBoxId(null);
                }}
                onUpdateImage={(imgId, patch) => updateFloatingImage(note.id, imgId, patch)}
                onDeleteImage={(imgId) => {
                  deleteFloatingImage(note.id, imgId);
                  if (selectedImageId === imgId) setSelectedImageId(null);
                }}
                onDuplicateImage={(img) => {
                  const maxZ = note.floatingImages.reduce((m, i) => Math.max(m, i.zIndex), 1);
                  addFloatingImage(note.id, {
                    ...structuredClone(img),
                    id: `img-${Date.now()}`,
                    x: img.x + 24,
                    y: img.y + 24,
                    zIndex: maxZ + 1,
                  });
                }}
                onOpenAnnotator={(img) => setAnnotatingImage(img)}
                onGenerateFlashcard={(img) => triggerAiFlashcardFromEditor(img)}
              />

              {/* OneNote-style Free-Positioning Text Box Layer */}
              <FloatingTextLayer
                boxes={note.floatingTextBoxes || []}
                selectedBoxId={selectedTextBoxId}
                readOnly={reviewMode}
                zoom={zoomLevel}
                spellcheckEnabled={settings.spellcheckEnabled && !reviewMode}
                spellcheckLanguages={settings.spellcheckLanguages}
                fallbackLang={settings.language === 'es' ? 'es' : 'en'}
                onSpellErrorClick={({ boxId, word, lang, start, end, rect }) => {
                  const suggestions = bilingualSpellchecker.getSuggestions(
                    word,
                    lang,
                    settings.spellcheckLanguages,
                    6
                  );
                  setSpellPopover({
                    word,
                    lang,
                    from: 0,
                    to: 0,
                    boxId,
                    boxStart: start,
                    boxEnd: end,
                    x: Math.min(window.innerWidth - 270, Math.max(12, rect.left)),
                    y: Math.min(window.innerHeight - 290, rect.bottom + 6),
                    suggestions,
                  });
                }}
                onSelectBox={(id) => {
                  setSelectedTextBoxId(id);
                  if (id) setSelectedImageId(null);
                }}
                onUpdateBox={(boxId, patch) => updateFloatingTextBox(note.id, boxId, patch)}
                onDeleteBox={(boxId) => {
                  deleteFloatingTextBox(note.id, boxId);
                  if (selectedTextBoxId === boxId) setSelectedTextBoxId(null);
                }}
                onDuplicateBox={(box) => {
                  const boxes = note.floatingTextBoxes || [];
                  const maxZ = boxes.reduce((m, b) => Math.max(m, b.zIndex), 2);
                  addFloatingTextBox(note.id, {
                    ...structuredClone(box),
                    id: `txt-${Date.now()}`,
                    x: box.x + 24,
                    y: box.y + 24,
                    zIndex: maxZ + 1,
                  });
                }}
              />
            </div>
          </div>
        </div>

        {/* Page Zoom Controls (25% - 200%, Reset 100%, Fit Page) */}
        <PageZoomControls
          zoom={zoomLevel}
          onZoomIn={() => setZoom(zoomLevel + 0.1)}
          onZoomOut={() => setZoom(zoomLevel - 0.1)}
          onResetZoom={() => setZoom(1)}
          onFitPage={handleFitPage}
        />

        {/* Clickable Table of Contents Drawer */}
        {tocOpen && (
          <aside className="no-print w-64 shrink-0 border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17191E] p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                <ListTree className="w-3.5 h-3.5 text-blue-600" /> {t.tableOfContents}
              </div>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {tocItems.length === 0 ? (
              <div className="text-xs text-neutral-400 leading-relaxed">
                {t.tocEmpty}
              </div>
            ) : (
              <div className="space-y-1">
                {tocItems.map((item) => (
                  <button
                    key={item.id + item.pos}
                    type="button"
                    onClick={() => {
                      if (!editor) return;
                      editor.commands.expandAllHeadings();
                      editor.chain().focus().setTextSelection(item.pos + 1).run();
                      const dom = editor.view.nodeDOM(item.pos) as HTMLElement | null;
                      dom?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    style={{ paddingLeft: `${(item.level - 1) * 12 + 8}px` }}
                    className="w-full text-left py-1 pr-2 rounded-md text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 truncate transition-colors"
                  >
                    {item.text}
                  </button>
                ))}
              </div>
            )}
          </aside>
        )}
        {/* Backlinks, Related Notes & Comments Drawer */}
        {backlinksPanelOpen && (
          <aside className="no-print w-72 shrink-0 border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17191E] flex flex-col overflow-hidden text-xs">
            <div className="px-3 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setRightTab('links')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md font-medium ${
                    rightTab === 'links'
                      ? 'bg-white dark:bg-[#232730] text-neutral-900 dark:text-neutral-100 shadow-xs'
                      : 'text-neutral-500'
                  }`}
                >
                  <Network className="w-3 h-3" /> Links ({backlinks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('comments')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md font-medium ${
                    rightTab === 'comments'
                      ? 'bg-white dark:bg-[#232730] text-neutral-900 dark:text-neutral-100 shadow-xs'
                      : 'text-neutral-500'
                  }`}
                >
                  <MessageSquare className="w-3 h-3" /> Comments ({(note.comments || []).length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setBacklinksPanelOpen(false)}
                className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {rightTab === 'links' ? (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                        Backlinks ({backlinks.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => editor?.chain().focus().insertContent('[[').run()}
                        className="text-[11px] text-blue-600 hover:underline flex items-center gap-0.5"
                      >
                        <Link2 className="w-3 h-3" /> Insert [[
                      </button>
                    </div>
                    {backlinks.length === 0 ? (
                      <div className="text-neutral-400 leading-relaxed">
                        No other notes reference this note yet. Type <code className="px-1 rounded bg-neutral-100 dark:bg-neutral-800">[[</code> in any note to connect topics.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {backlinks.map((b) => (
                          <div
                            key={b.sourceNote.id}
                            onClick={(e) => {
                              if (e.altKey || e.shiftKey) openInSplitScreen(b.sourceNote.id);
                              else openNote(b.sourceNote.id);
                            }}
                            className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-blue-400 cursor-pointer space-y-1"
                          >
                            <div className="font-medium text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                              <span>{b.sourceNote.icon || '📝'}</span>
                              <span className="truncate">{b.sourceNote.title}</span>
                            </div>
                            {b.snippet && (
                              <div className="text-[11px] text-neutral-500 line-clamp-2">
                                {b.snippet}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="font-semibold text-neutral-900 dark:text-neutral-100 mb-2">
                      Related Notes
                    </div>
                    {relatedNotes.length === 0 ? (
                      <div className="text-neutral-400">No related notes detected yet.</div>
                    ) : (
                      <div className="space-y-1">
                        {relatedNotes.map((rel) => (
                          <button
                            key={rel.note.id}
                            type="button"
                            onClick={(e) => {
                              if (e.altKey || e.shiftKey) openInSplitScreen(rel.note.id);
                              else openNote(rel.note.id);
                            }}
                            className="w-full p-2 rounded-lg border border-neutral-200/80 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 text-left flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-medium text-neutral-700 dark:text-neutral-300">
                              {rel.note.icon} {rel.note.title}
                            </span>
                            <span className="text-[10px] text-neutral-400 shrink-0">{rel.detail}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  {(note.comments || []).length === 0 ? (
                    <div className="text-neutral-400 leading-relaxed">
                      Select text in the note and click the comment icon on the floating toolbar to anchor study reminders here.
                    </div>
                  ) : (
                    (note.comments || []).map((c) => (
                      <div
                        key={c.id}
                        className={`p-2.5 rounded-lg border space-y-1.5 ${
                          c.resolved
                            ? 'border-neutral-200/70 dark:border-neutral-800 opacity-60'
                            : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20'
                        }`}
                      >
                        {c.quote && (
                          <div className="text-[11px] italic text-neutral-500 border-l-2 border-amber-400 pl-2 line-clamp-2">
                            &ldquo;{c.quote}&rdquo;
                          </div>
                        )}
                        <div className="text-neutral-800 dark:text-neutral-200">{c.text}</div>
                        <div className="flex items-center justify-between pt-1 text-[10px] text-neutral-400">
                          <span className="tabular-nums">
                            {new Date(c.createdAt).toLocaleDateString()}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleResolveNoteComment(note.id, c.id)}
                              className="text-emerald-600 hover:underline"
                            >
                              {c.resolved ? 'Reopen' : 'Resolve'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteNoteComment(note.id, c.id)}
                              className="text-neutral-400 hover:text-red-500"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Contextual Floating Formatting Toolbar */}
      {editor && !reviewMode && (
        <FloatingSelectionToolbar
          editor={editor}
          noteId={note.id}
          onCopyFormat={handleToggleFormatPainter}
          formatPainterActive={Boolean(formatPainterStyle)}
          onAddComment={(quote, commentText) => {
            addNoteComment(note.id, { quote, text: commentText });
            setRightTab('comments');
            setBacklinksPanelOpen(true);
          }}
          onAskAi={() => openAiAssistant({ context: buildCurrentAiContext() })}
          onGenerateFlashcard={() => triggerAiFlashcardFromEditor()}
        />
      )}

      {/* [[ WikiLink Autocomplete Menu */}
      {wikiState.open && editor && !reviewMode && (
        <div
          data-floating-menu="true"
          style={{ top: wikiState.position.top, left: wikiState.position.left }}
          className="no-print fixed z-50 w-72 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-1.5 text-xs"
        >
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
            Link Note [[
          </div>
          {wikiMatches.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                insertWikiLinkNode(m.id, m.title);
              }}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left ${
                wikiState.selectedIdx === idx
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                  : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <span>{m.icon || '📝'}</span>
              <span className="truncate flex-1 font-medium">{m.title}</span>
            </button>
          ))}
          {wikiState.query.trim() && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                const created = createNote({
                  title: wikiState.query.trim(),
                  folderId: note.folderId,
                  openImmediately: false,
                });
                insertWikiLinkNode(created.id, created.title);
              }}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-emerald-700 dark:text-emerald-400 ${
                wikiState.selectedIdx === wikiMatches.length
                  ? 'bg-emerald-50 dark:bg-emerald-950/50'
                  : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Create &amp; link [[{wikiState.query.trim()}]]</span>
            </button>
          )}
        </div>
      )}

      {/* Slash Command Palette */}
      {slashState.open && editor && !reviewMode && (
        <div data-floating-menu="true">
          <SlashCommandMenu
            editor={editor}
            position={slashState.position}
            query={slashState.query}
            onClose={() => setSlashState((s) => ({ ...s, open: false }))}
            onInsertImage={() => fileInputRef.current?.click()}
            onInsertTextBox={() => spawnFreeTextBox()}
            onOpenTemplates={() => setTemplatesOpen(true)}
          />
        </div>
      )}

      {/* Modals */}
      {annotatingImage && (
        <ImageAnnotatorModal
          image={annotatingImage}
          onSave={(patch) => updateFloatingImage(note.id, annotatingImage.id, patch)}
          onClose={() => setAnnotatingImage(null)}
        />
      )}

      {equationOpen && editor && (
        <EquationModal
          onInsert={(latex) =>
            editor.chain().focus().insertContent({ type: 'mathBlock', attrs: { latex } }).run()
          }
          onClose={() => setEquationOpen(false)}
        />
      )}

      {convertTableOpen && editor && (
        <ConvertTextToTableModal editor={editor} onClose={() => setConvertTableOpen(false)} />
      )}

      {templatesOpen && (
        <TemplatePickerModal
          mode="insert"
          currentNote={note}
          onSelectTemplate={handleInsertTemplate}
          onClose={() => setTemplatesOpen(false)}
        />
      )}

      {historyOpen && (
        <VersionHistoryModal
          note={note}
          onRestore={(vid) => restoreNoteVersion(note.id, vid)}
          onSaveSnapshot={() => saveManualSnapshot(note.id)}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {flashcardDraft && (
        <div
          onClick={() => setFlashcardDraft(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!flashcardDraft.front.trim() || !flashcardDraft.back.trim()) return;
              addFlashcard({
                front: flashcardDraft.front.trim(),
                back: flashcardDraft.back.trim(),
                tags: [...note.tags],
                noteId: note.id,
                noteTitle: note.title,
              });
              setFlashcardDraft(null);
            }}
            className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Layers className="w-4 h-4 text-blue-600" /> {t.newFlashcard}
              </div>
              <button type="button" onClick={() => setFlashcardDraft(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">{t.questionFront}</label>
              <textarea
                rows={3}
                value={flashcardDraft.front}
                onChange={(e) => setFlashcardDraft({ ...flashcardDraft, front: e.target.value })}
                placeholder="..."
                className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">{t.answerBack}</label>
              <textarea
                rows={3}
                autoFocus
                value={flashcardDraft.back}
                onChange={(e) => setFlashcardDraft({ ...flashcardDraft, back: e.target.value })}
                placeholder="..."
                className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-neutral-400 flex items-center gap-1">
                <FileText className="w-3 h-3" /> {note.title}
              </span>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> {t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bilingual Word Corrector Popover */}
      {spellPopover && (
        <div
          data-spell-popover="true"
          onClick={(e) => e.stopPropagation()}
          style={{ left: spellPopover.x, top: spellPopover.y }}
          className="no-print fixed z-50 w-64 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-2 text-xs"
        >
          <div className="px-2 py-1.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <SpellCheck2 className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span className="font-mono font-semibold text-red-600 dark:text-red-400 truncate">
                {spellPopover.word}
              </span>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 shrink-0">
              {spellPopover.lang === 'es' ? 'ES' : 'EN'}
            </span>
          </div>

          <div className="py-1.5 max-h-48 overflow-y-auto space-y-0.5">
            <div className="px-2 pb-1 text-[10px] font-semibold text-neutral-400">
              {t.spellcheckSuggestions} ·{' '}
              {spellPopover.lang === 'es' ? t.spellcheckDetectedEs : t.spellcheckDetectedEn}
            </div>
            {spellPopover.suggestions.length === 0 ? (
              <div className="px-2 py-1.5 text-[11px] text-neutral-400 italic">
                {t.spellcheckNoSuggestions}
              </div>
            ) : (
              spellPopover.suggestions.map((item) => (
                <button
                  key={`${item.lang}-${item.word}`}
                  type="button"
                  onClick={() => {
                    if (
                      spellPopover.boxId &&
                      spellPopover.boxStart !== undefined &&
                      spellPopover.boxEnd !== undefined
                    ) {
                      const targetBox = (note.floatingTextBoxes || []).find(
                        (b) => b.id === spellPopover.boxId
                      );
                      if (targetBox) {
                        const updatedText =
                          targetBox.text.slice(0, spellPopover.boxStart) +
                          item.word +
                          targetBox.text.slice(spellPopover.boxEnd);
                        updateFloatingTextBox(note.id, targetBox.id, { text: updatedText });
                      }
                    } else if (editor) {
                      editor
                        .chain()
                        .focus()
                        .insertContentAt(
                          { from: spellPopover.from, to: spellPopover.to },
                          item.word
                        )
                        .run();
                    }
                    setSpellPopover(null);
                  }}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 text-left transition-colors font-medium text-neutral-800 dark:text-neutral-100"
                >
                  <span>{item.word}</span>
                  <span className="text-[10px] font-mono text-neutral-400">
                    {item.lang.toUpperCase()}
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="pt-1.5 border-t border-neutral-100 dark:border-neutral-800 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => {
                bilingualSpellchecker.ignoreWord(spellPopover.word);
                setSpellPopover(null);
              }}
              className="px-2 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 font-medium text-center"
            >
              {t.spellcheckIgnore}
            </button>
            <button
              type="button"
              onClick={() => {
                addCustomWord(spellPopover.word);
                setSpellPopover(null);
              }}
              className="px-2 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-blue-600 dark:text-blue-400 font-medium text-center truncate"
              title={t.spellcheckAddDict}
            >
              {t.spellcheckAddDict}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
