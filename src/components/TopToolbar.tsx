import type { Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardPaste,
  Code,
  Columns2,
  Download,
  Eye,
  FileText,
  FlaskConical,
  Globe,
  Highlighter,
  History,
  Image as ImageIcon,
  Indent,
  Italic,
  Layers,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Maximize2,
  Mic,
  Minimize2,
  Minus,
  MoreHorizontal,
  Network,
  Outdent,
  Paintbrush,
  PanelLeftOpen,
  PanelTopClose,
  Palette,
  Pin,
  Plus,
  Redo2,
  Search,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  SpellCheck2,
  Star,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table2,
  Type,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { LANGUAGE_LABELS, useTranslations, type AppLanguage } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { Note, PageWidthMode, SpacingConfig } from '../types/remonote';
import {
  exportNoteToDOCX,
  exportNoteToHTML,
  exportNoteToMarkdown,
  exportNoteToPDF,
  exportNoteToTXT,
} from '../utils/exportImport';
import {
  formatKeyCombo,
  SECONDARY_HIGHLIGHT_COMBO,
  SECONDARY_TEXT_COLOR_COMBO,
} from '../utils/shortcuts';
import { MedicalSymbolsPopover } from './MedicalToolkitModals';
import { PageLayoutPopover } from './PageLayoutPopover';
import { SpacingPanel } from './SpacingPanel';
import { TableControlsPopover } from './TableControlsPopover';

interface TopToolbarProps {
  editor: Editor | null;
  note: Note;
  activeTextColor: string | null;
  activeHighlightColor: string | null;
  onApplyTextColor: (color: string | null) => void;
  onApplyHighlightColor: (color: string | null) => void;
  onInsertImageClick: () => void;
  onInsertTextBoxClick: () => void;
  reviewMode: boolean;
  onToggleReviewMode: () => void;
  onOpenEquationModal: () => void;
  onOpenConvertTableModal: () => void;
  onOpenTemplatesModal: () => void;
  onOpenVersionHistory: () => void;
  onCreateFlashcardFromSelection: () => void;
  onToggleDocSearch: () => void;
  spellErrorCount?: number;
  onToggleFormatPainter?: () => void;
  formatPainterActive?: boolean;
  onToggleLectureMode?: () => void;
  lectureModeActive?: boolean;
  onPastePlainText?: () => void;
}

const FONT_OPTIONS = [
  { label: 'Public Sans', value: "'Public Sans', system-ui, sans-serif" },
  { label: 'Plus Jakarta', value: "'Plus Jakarta Sans', system-ui, sans-serif" },
  { label: 'Source Serif', value: "'Source Serif 4', Georgia, serif" },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', monospace" },
];

const SIZE_OPTIONS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36];

function scaleSpacingForFontSize(
  spacing: SpacingConfig,
  oldSize: number,
  newSize: number
): SpacingConfig {
  const safeOld = Math.max(6, oldSize || 15);
  if (safeOld === newSize) return spacing;
  const ratio = newSize / safeOld;
  const scalePx = (val: number, minPositive: number, max: number) =>
    val > 0 ? Math.min(max, Math.max(minPositive, Math.round(val * ratio))) : 0;

  return {
    ...spacing,
    spaceBefore: scalePx(spacing.spaceBefore, 1, 48),
    spaceAfter: scalePx(spacing.spaceAfter, 1, 48),
    headingGap: Math.min(48, Math.max(2, Math.round(spacing.headingGap * ratio))),
    listGap: scalePx(spacing.listGap, 1, 32),
    textIndent: scalePx(spacing.textIndent, 2, 72),
  };
}

const NOTE_ICONS = ['📝', '⚡', '🫀', '🧠', '💊', '🩺', '🦴', '🧬', '📈', '🔬', '📋', '⚠️'];

export const TopToolbar: React.FC<TopToolbarProps> = ({
  editor,
  note,
  activeTextColor,
  activeHighlightColor,
  onApplyTextColor,
  onApplyHighlightColor,
  onInsertImageClick,
  onInsertTextBoxClick,
  reviewMode,
  onToggleReviewMode,
  onOpenEquationModal,
  onOpenConvertTableModal,
  onOpenTemplatesModal,
  onOpenVersionHistory,
  onCreateFlashcardFromSelection,
  onToggleDocSearch,
  spellErrorCount = 0,
  onToggleFormatPainter,
  formatPainterActive = false,
  onToggleLectureMode,
  lectureModeActive = false,
  onPastePlainText,
}) => {
  const {
    settings,
    updateSettings,
    updateNote,
    togglePin,
    toggleFavorite,
    folders,
    saveStatus,
    tocOpen,
    setTocOpen,
    distractionFree,
    setDistractionFree,
    closeNoteToDashboard,
    splitScreenNoteId,
    openInSplitScreen,
    closeSplitScreen,
    backlinksPanelOpen,
    setBacklinksPanelOpen,
    notes,
    toggleRibbon,
  } = useAppStore();

  const t = useTranslations(settings.language);

  const [openPopover, setOpenPopover] = useState<
    null | 'spacing' | 'symbols' | 'colors' | 'export' | 'more' | 'table' | 'layout' | 'spellcheck' | 'docInfo'
  >(null);
  const [newTag, setNewTag] = useState('');
  const [lastUsedTextColor, setLastUsedTextColor] = useState<string>(
    () => settings.shortcuts.find((s) => s.type === 'text' && s.color !== 'inherit')?.color || '#2563EB'
  );
  const [lastUsedHighlightColor, setLastUsedHighlightColor] = useState<string>(
    () => settings.shortcuts.find((s) => s.type === 'highlight')?.color || '#FEF08A'
  );
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (activeTextColor) setLastUsedTextColor(activeTextColor);
  }, [activeTextColor]);

  useEffect(() => {
    if (activeHighlightColor) setLastUsedHighlightColor(activeHighlightColor);
  }, [activeHighlightColor]);

  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && headerRef.current?.contains(target)) return;
      setOpenPopover(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [openPopover]);

  if (!editor) return null;

  const currentFolder = folders.find((f) => f.id === note.folderId);
  const wordCount = note.contentText ? note.contentText.trim().split(/\s+/).filter(Boolean).length : 0;

  const vis = settings.toolbarVisibility;
  const inTable = editor.isActive('table');
  const selectionFontSizeRaw = editor.getAttributes('textStyle').fontSize as string | undefined;
  const blockFontSizeAttr = editor.getAttributes('paragraph').blockFontSize as number | null | undefined;
  const activeFontSize = selectionFontSizeRaw
    ? parseInt(selectionFontSizeRaw, 10) || blockFontSizeAttr || note.fontSize
    : blockFontSizeAttr || note.fontSize;

  const activeHeadingLevel = [1, 2, 3, 4, 5, 6].find((lvl) =>
    editor.isActive('heading', { level: lvl })
  );

  const btnCls = (active = false) =>
    `p-1.5 rounded-md transition-colors shrink-0 ${
      active
        ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
        : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
    }`;

  const handleLink = () => {
    const prev = editor.getAttributes('link').href || '';
    const url = window.prompt('Enter hyperlink URL:', prev);
    if (url === null) return;
    if (url === '') editor.chain().focus().unsetLink().run();
    else editor.chain().focus().setLink({ href: url }).run();
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = settings.presets.find((p) => p.id === presetId);
    if (!preset) return;
    updateNote(note.id, {
      fontFamily: preset.fontFamily,
      fontSize: preset.fontSize,
      pageWidth: preset.pageWidth,
      spacing: { ...preset.spacing },
    });
  };

  return (
    <header
      ref={headerRef}
      onMouseDown={(e) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag && ['INPUT', 'SELECT', 'TEXTAREA', 'OPTION'].includes(tag)) return;
        e.preventDefault();
      }}
      className="no-print sticky top-0 z-30 border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#17191E]/95 backdrop-blur-xs"
    >
      {/* Row 1: Compact Main Controls */}
      <div className="px-3 py-1.5 flex items-center gap-1 flex-wrap">
        {settings.sidebarCollapsed && (
          <button
            type="button"
            onClick={() => updateSettings({ sidebarCollapsed: false })}
            className={btnCls(false)}
            title="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={closeNoteToDashboard}
          className="px-2 py-1 rounded-md text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap"
          title={t.backToNotes}
        >
          {t.backToNotes}
        </button>

        <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className={`${btnCls(false)} disabled:opacity-35`}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className={`${btnCls(false)} disabled:opacity-35`}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        {vis.formatting && (
          <>
            <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />

            {/* Block / Heading Selector */}
            <select
              value={activeHeadingLevel ? `h${activeHeadingLevel}` : 'p'}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'p') editor.chain().focus().setParagraph().run();
                else editor.chain().focus().toggleHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6 }).run();
              }}
              className="w-[106px] px-2 py-1 rounded-md text-xs font-medium border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none truncate"
              title="Block type"
            >
              <option value="p">{t.paragraph}</option>
              <option value="h1">{t.heading} 1</option>
              <option value="h2">{t.heading} 2</option>
              <option value="h3">{t.heading} 3</option>
              <option value="h4">{t.heading} 4</option>
              <option value="h5">{t.heading} 5</option>
              <option value="h6">{t.heading} 6</option>
            </select>

            {/* Font Family & Size */}
            <select
              value={note.fontFamily}
              onChange={(e) => {
                updateNote(note.id, { fontFamily: e.target.value });
                editor.chain().focus().setFontFamily(e.target.value).run();
              }}
              className="hidden xl:block px-2 py-1 rounded-md text-xs border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none max-w-[115px]"
              title="Font family"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>

            <select
              value={activeFontSize}
              onChange={(e) => {
                const sz = Number(e.target.value);
                const { from, to, empty } = editor.state.selection;
                const docSize = editor.state.doc.content.size;
                const isFullDocument = !empty && from <= 1 && to >= Math.max(1, docSize - 1);

                if (empty || isFullDocument) {
                  const nextSpacing = scaleSpacingForFontSize(note.spacing, note.fontSize, sz);
                  updateNote(note.id, { fontSize: sz, spacing: nextSpacing });

                  if (isFullDocument) {
                    editor.chain().focus().unsetFontSize().run();
                    const tr = editor.state.tr;
                    let modified = false;
                    editor.state.doc.descendants((node, pos) => {
                      if (node.type.name === 'paragraph' && node.attrs.blockFontSize != null) {
                        tr.setNodeMarkup(pos, undefined, { ...node.attrs, blockFontSize: null });
                        modified = true;
                      }
                    });
                    if (modified) editor.view.dispatch(tr);
                  } else {
                    editor.chain().focus().unsetFontSize().run();
                    const { $from } = editor.state.selection;
                    for (let d = $from.depth; d >= 0; d--) {
                      const n = $from.node(d);
                      if (n.type.name === 'paragraph' && n.attrs.blockFontSize != null) {
                        const tr = editor.state.tr.setNodeMarkup($from.before(d), undefined, {
                          ...n.attrs,
                          blockFontSize: null,
                        });
                        editor.view.dispatch(tr);
                        break;
                      }
                    }
                  }
                } else {
                  editor.chain().focus().setFontSize(`${sz}px`).run();
                  const tr = editor.state.tr;
                  let modified = false;
                  editor.state.doc.nodesBetween(from, to, (node, pos) => {
                    if (node.type.name === 'paragraph') {
                      const nodeStart = pos + 1;
                      const nodeEnd = pos + node.nodeSize - 1;
                      const coversAllText =
                        (from <= nodeStart && to >= nodeEnd) ||
                        editor.state.doc.textBetween(nodeStart, nodeEnd).trim() ===
                          editor.state.doc
                            .textBetween(Math.max(from, nodeStart), Math.min(to, nodeEnd))
                            .trim();
                      if (coversAllText && node.attrs.blockFontSize !== sz) {
                        tr.setNodeMarkup(pos, undefined, { ...node.attrs, blockFontSize: sz });
                        modified = true;
                      }
                    }
                  });
                  if (modified) editor.view.dispatch(tr);
                }
              }}
              className="px-1.5 py-1 rounded-md text-xs border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none tabular-nums"
              title={t.fontSizeTitle}
            >
              {SIZE_OPTIONS.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}px
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={btnCls(editor.isActive('bold'))}
              title="Bold (Ctrl+B)"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={btnCls(editor.isActive('italic'))}
              title="Italic (Ctrl+I)"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              className={btnCls(editor.isActive('underline'))}
              title="Underline (Ctrl+U)"
            >
              <UnderlineIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleStrike().run()}
              className={btnCls(editor.isActive('strike'))}
              title="Strikethrough"
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleSuperscript().run()}
              className={btnCls(editor.isActive('superscript'))}
              title="Superscript"
            >
              <SuperscriptIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleSubscript().run()}
              className={btnCls(editor.isActive('subscript'))}
              title="Subscript"
            >
              <SubscriptIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleCode().run()}
              className={btnCls(editor.isActive('code'))}
              title="Inline code"
            >
              <Code className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleLink}
              className={btnCls(editor.isActive('link'))}
              title="Insert link"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {/* Active Color & Highlight Quick Buttons + Shortcuts Popover */}
        {vis.colorStatus && (() => {
          const matchedTextSc = settings.shortcuts.find(
            (s) => s.type === 'text' && s.color === (activeTextColor || lastUsedTextColor)
          );
          const matchedHlSc = settings.shortcuts.find(
            (s) => s.type === 'highlight' && s.color === (activeHighlightColor || lastUsedHighlightColor)
          );
          const textColorShortcutText = matchedTextSc
            ? `${formatKeyCombo(SECONDARY_TEXT_COLOR_COMBO)} · ${formatKeyCombo(matchedTextSc.keyCombo)}`
            : formatKeyCombo(SECONDARY_TEXT_COLOR_COMBO);
          const highlightShortcutText = matchedHlSc
            ? `${formatKeyCombo(SECONDARY_HIGHLIGHT_COMBO)} · ${formatKeyCombo(matchedHlSc.keyCombo)}`
            : formatKeyCombo(SECONDARY_HIGHLIGHT_COMBO);

          return (
          <div className="relative flex items-center gap-0.5">
            <div className="relative group/tc">
              <button
                type="button"
                onClick={() => {
                  onApplyTextColor(activeTextColor ? null : lastUsedTextColor);
                }}
                className={btnCls(Boolean(activeTextColor))}
                title={`Text Color (${textColorShortcutText})`}
                aria-label={`Text Color (${textColorShortcutText})`}
              >
                <span className="flex flex-col items-center leading-none">
                  <span className="text-[12px] font-bold leading-none">A</span>
                  <span
                    className="w-3.5 h-[3px] rounded-full mt-0.5"
                    style={{ backgroundColor: activeTextColor || lastUsedTextColor }}
                  />
                </span>
              </button>
              <span className="pointer-events-none opacity-0 group-hover/tc:opacity-100 group-focus-within/tc:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 top-full mt-1.5 z-50 px-2 py-1 rounded-md bg-neutral-900 dark:bg-neutral-800 text-white text-[10px] font-medium whitespace-nowrap shadow-md">
                Text Color · {textColorShortcutText}
              </span>
            </div>

            <div className="relative group/hl">
              <button
                type="button"
                onClick={() => {
                  onApplyHighlightColor(activeHighlightColor ? null : lastUsedHighlightColor);
                }}
                className={btnCls(Boolean(activeHighlightColor))}
                title={`Highlight (${highlightShortcutText})`}
                aria-label={`Highlight (${highlightShortcutText})`}
              >
                <span className="flex flex-col items-center leading-none">
                  <Highlighter className="w-3.5 h-3.5" />
                  <span
                    className="w-3.5 h-[3px] rounded-full mt-0.5"
                    style={{ backgroundColor: activeHighlightColor || lastUsedHighlightColor }}
                  />
                </span>
              </button>
              <span className="pointer-events-none opacity-0 group-hover/hl:opacity-100 group-focus-within/hl:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 top-full mt-1.5 z-50 px-2 py-1 rounded-md bg-neutral-900 dark:bg-neutral-800 text-white text-[10px] font-medium whitespace-nowrap shadow-md">
                Highlight · {highlightShortcutText}
              </span>
            </div>

            <div className="relative group/pal">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'colors' ? null : 'colors')}
                className="px-1.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1 text-xs"
                title={`Colors & Shortcuts (${formatKeyCombo(SECONDARY_TEXT_COLOR_COMBO)}, ${formatKeyCombo(SECONDARY_HIGHLIGHT_COMBO)})`}
              >
                <Palette className="w-3.5 h-3.5" />
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>
              {openPopover !== 'colors' && (
                <span className="pointer-events-none opacity-0 group-hover/pal:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 top-full mt-1.5 z-50 px-2 py-1 rounded-md bg-neutral-900 dark:bg-neutral-800 text-white text-[10px] font-medium whitespace-nowrap shadow-md">
                  Colors · {formatKeyCombo(SECONDARY_TEXT_COLOR_COMBO)} / {formatKeyCombo(SECONDARY_HIGHLIGHT_COMBO)}
                </span>
              )}
            </div>

            {openPopover === 'colors' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-full mt-1.5 w-72 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-3 z-50 text-xs space-y-3"
              >
                <div>
                  <div className="text-[11px] font-semibold text-neutral-400 mb-1.5">
                    Text Color Shortcuts
                  </div>
                  <div className="space-y-1">
                    {settings.shortcuts
                      .filter((s) => s.type === 'text')
                      .map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => {
                            onApplyTextColor(sc.color === 'inherit' ? null : sc.color);
                            setOpenPopover(null);
                          }}
                          className="w-full flex items-center justify-between px-2 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-neutral-300"
                              style={{
                                backgroundColor: sc.color === 'inherit' ? '#17191E' : sc.color,
                              }}
                            />
                            <span>{sc.label}</span>
                          </span>
                          <kbd className="text-[10px] font-mono text-neutral-400">
                            {formatKeyCombo(sc.keyCombo)}
                          </kbd>
                        </button>
                      ))}
                  </div>
                </div>
                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-neutral-400">
                      Highlight Shortcuts
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyHighlightColor(null);
                        setOpenPopover(null);
                      }}
                      className="text-[11px] text-blue-600 hover:underline"
                    >
                      Clear Highlight
                    </button>
                  </div>
                  <div className="space-y-1">
                    {settings.shortcuts
                      .filter((s) => s.type === 'highlight')
                      .map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => {
                            onApplyHighlightColor(sc.color);
                            setOpenPopover(null);
                          }}
                          className="w-full flex items-center justify-between px-2 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded border border-neutral-300"
                              style={{ backgroundColor: sc.color }}
                            />
                            <span>{sc.label}</span>
                          </span>
                          <kbd className="text-[10px] font-mono text-neutral-400">
                            {formatKeyCombo(sc.keyCombo)}
                          </kbd>
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </div>
          );
        })()}

        {vis.alignment && (
          <>
            <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
              className={btnCls(editor.isActive({ textAlign: 'left' }))}
              title="Align left"
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
              className={btnCls(editor.isActive({ textAlign: 'center' }))}
              title="Align center"
            >
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
              className={btnCls(editor.isActive({ textAlign: 'right' }))}
              title="Align right"
            >
              <AlignRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('justify').run()}
              className={btnCls(editor.isActive({ textAlign: 'justify' }))}
              title="Justify"
            >
              <AlignJustify className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {vis.lists && (
          <>
            <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              className={btnCls(editor.isActive('bulletList'))}
              title="Bullet list"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              className={btnCls(editor.isActive('orderedList'))}
              title="Numbered list"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleTaskList().run()}
              className={btnCls(editor.isActive('taskList'))}
              title="Checklist"
            >
              <CheckSquare className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (editor.can().sinkListItem('listItem')) editor.chain().focus().sinkListItem('listItem').run();
                else if (editor.can().sinkListItem('taskItem')) editor.chain().focus().sinkListItem('taskItem').run();
              }}
              className={btnCls(false)}
              title="Indent (Tab)"
            >
              <Indent className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (editor.can().liftListItem('listItem')) editor.chain().focus().liftListItem('listItem').run();
                else if (editor.can().liftListItem('taskItem')) editor.chain().focus().liftListItem('taskItem').run();
              }}
              className={btnCls(false)}
              title="Outdent (Shift+Tab)"
            >
              <Outdent className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {vis.insert && (
          <>
            <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />
            <button
              type="button"
              onClick={onInsertImageClick}
              className={btnCls(false)}
              title={t.addDiagram}
            >
              <ImageIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onInsertTextBoxClick}
              className={btnCls(false)}
              title={t.addTextBox}
            >
              <Type className="w-3.5 h-3.5" />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'table' ? null : 'table')}
                className={btnCls(inTable || openPopover === 'table')}
                title={inTable ? 'Table & cell formatting' : 'Insert table'}
              >
                <Table2 className="w-3.5 h-3.5" />
              </button>
              {openPopover === 'table' && (
                <div className="absolute left-0 top-full mt-1.5 z-50">
                  <TableControlsPopover
                    editor={editor}
                    onClose={() => setOpenPopover(null)}
                  />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenEquationModal}
              className={btnCls(false)}
              title="Insert LaTeX Equation"
            >
              <Sigma className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
              className={btnCls(false)}
              title="Insert Divider"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {vis.medical && (
          <>
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'symbols' ? null : 'symbols')}
                className={btnCls(openPopover === 'symbols')}
                title="Medical Symbols, Greek & Ions"
              >
                <FlaskConical className="w-3.5 h-3.5" />
              </button>
              {openPopover === 'symbols' && (
                <div className="absolute left-0 top-full mt-1.5 z-50">
                  <MedicalSymbolsPopover
                    onInsert={(sym) => editor.chain().focus().insertContent(sym).run()}
                    onClose={() => setOpenPopover(null)}
                  />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: 'callout',
                    attrs: { calloutType: 'clinical-pearl', title: 'Clinical Pearl' },
                    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'High-yield clinical note...' }] }],
                  })
                  .run()
              }
              className={btnCls(false)}
              title="Insert Clinical Callout"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCreateFlashcardFromSelection}
              className={btnCls(false)}
              title="Create Flashcard from selected text"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {vis.spacing && (
          <div className="flex items-center gap-1">
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'layout' ? null : 'layout')}
                className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 ${
                  openPopover === 'layout' || (note.pageLayout && (note.pageLayout.columns > 1 || note.pageLayout.orientation === 'landscape'))
                    ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
                }`}
                title="Page Layout (Orientation, Columns, Margins)"
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Layout</span>
              </button>
              {openPopover === 'layout' && (
                <div className="absolute right-0 top-full mt-1.5 z-50">
                  <PageLayoutPopover
                    editor={editor}
                    note={note}
                    onUpdateLayout={(pageLayout) => updateNote(note.id, { pageLayout })}
                    onUpdatePageWidth={(pageWidth) => updateNote(note.id, { pageWidth })}
                    onUpdateMargins={(pageMarginX, pageMarginY) =>
                      updateNote(note.id, {
                        spacing: { ...note.spacing, pageMarginX, pageMarginY },
                      })
                    }
                    onClose={() => setOpenPopover(null)}
                  />
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'spacing' ? null : 'spacing')}
                className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 ${
                  openPopover === 'spacing'
                    ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
                }`}
                title="Line Spacing & Paragraph Spacing"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.spacing}</span>
              </button>
              {openPopover === 'spacing' && (
                <div className="absolute right-0 top-full mt-1.5 z-50">
                  <SpacingPanel
                    note={note}
                    onUpdateSpacing={(spacing: SpacingConfig) => updateNote(note.id, { spacing })}
                    onApplyPreset={handleApplyPreset}
                    onClose={() => setOpenPopover(null)}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right Side Utilities */}
        <div className="ml-auto flex items-center gap-1">
          <span className="min-w-[56px] text-right text-[11px] text-neutral-400 dark:text-neutral-500 px-1.5 tabular-nums whitespace-nowrap">
            {saveStatus === 'saving' ? t.saving : saveStatus === 'error' ? t.saveError : t.saved}
          </span>

          {/* Quick Language Selector */}
          <div className="hidden sm:flex items-center gap-1 px-1.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-[11px] text-neutral-600 dark:text-neutral-300">
            <Globe className="w-3 h-3 text-neutral-400" />
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as AppLanguage })}
              className="bg-transparent outline-none cursor-pointer font-medium"
              title={t.languageLabel}
            >
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((code) => (
                <option key={code} value={code} className="bg-white dark:bg-neutral-900">
                  {code.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          {/* Bilingual EN/ES Word Corrector Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'spellcheck' ? null : 'spellcheck')}
              className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors ${
                settings.spellcheckEnabled
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
              }`}
              title={t.spellcheck}
            >
              <SpellCheck2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline text-[11px]">
                {settings.spellcheckLanguages.length === 2
                  ? 'ES/EN'
                  : settings.spellcheckLanguages[0]?.toUpperCase() || 'OFF'}
              </span>
              {settings.spellcheckEnabled && spellErrorCount > 0 && (
                <span className="px-1 rounded-full bg-red-500 text-white text-[10px] leading-tight tabular-nums">
                  {spellErrorCount}
                </span>
              )}
            </button>

            {openPopover === 'spellcheck' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1.5 w-64 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-3 z-50 text-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                    {t.spellcheck}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.spellcheckEnabled}
                    onChange={(e) => updateSettings({ spellcheckEnabled: e.target.checked })}
                    className="accent-blue-600 cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  {t.spellcheckDesc}
                </p>
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-neutral-400">{t.spellcheckMode}</div>
                  <div className="grid grid-cols-1 gap-1">
                    {(
                      [
                        { key: 'bilingual', langs: ['en', 'es'] as ('en' | 'es')[], label: t.spellcheckBilingual },
                        { key: 'es', langs: ['es'] as ('en' | 'es')[], label: t.spellcheckEsOnly },
                        { key: 'en', langs: ['en'] as ('en' | 'es')[], label: t.spellcheckEnOnly },
                      ] as const
                    ).map((opt) => {
                      const active =
                        opt.langs.length === settings.spellcheckLanguages.length &&
                        opt.langs.every((l) => settings.spellcheckLanguages.includes(l));
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            updateSettings({
                              spellcheckEnabled: true,
                              spellcheckLanguages: opt.langs,
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-left border transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="pt-1 border-t border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-500 flex items-center justify-between">
                  <span>
                    {spellErrorCount === 0
                      ? t.spellcheckAllClear
                      : `${spellErrorCount} ${t.spellcheckErrorsCount}`}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleReviewMode}
            className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors ${
              reviewMode
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
            }`}
            title={t.pageReview}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{reviewMode ? t.exitReview : t.pageReview}</span>
          </button>

          <button
            type="button"
            onClick={() => editor.commands.expandAllHeadings()}
            className={btnCls(false)}
            title={t.expandAll}
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.commands.collapseAllHeadings()}
            className={btnCls(false)}
            title={t.collapseAll}
          >
            <ChevronsDownUp className="w-3.5 h-3.5" />
          </button>

          {onToggleFormatPainter && (
            <button
              type="button"
              onClick={onToggleFormatPainter}
              className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors ${
                formatPainterActive
                  ? 'bg-blue-600 text-white'
                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
              }`}
              title="Format Painter (copy selection/paragraph formatting, click target to apply)"
            >
              <Paintbrush className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (splitScreenNoteId) {
                closeSplitScreen();
              } else {
                const candidate = notes.find((n) => !n.isTrashed && n.id !== note.id);
                if (candidate) openInSplitScreen(candidate.id);
              }
            }}
            className={btnCls(Boolean(splitScreenNoteId))}
            title={splitScreenNoteId ? t.closeSplit : t.splitScreen}
          >
            <Columns2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setBacklinksPanelOpen(!backlinksPanelOpen)}
            className={btnCls(backlinksPanelOpen)}
            title={t.backlinks}
          >
            <Network className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setTocOpen(!tocOpen)}
            className={btnCls(tocOpen)}
            title={t.tableOfContents}
          >
            <ListTree className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleDocSearch}
            className={btnCls(false)}
            title={t.findInDoc}
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          {distractionFree && (
            <button
              type="button"
              onClick={() => setDistractionFree(false)}
              className="px-2 py-1 rounded-md text-xs font-medium bg-neutral-200/70 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 flex items-center gap-1 whitespace-nowrap"
              title={t.exitFocusMode}
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.exitFocusMode}</span>
            </button>
          )}

          {vis.exportActions && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'export' ? null : 'export')}
                className="px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800"
                title={t.exportBtn}
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.exportBtn}</span>
              </button>
              {openPopover === 'export' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-1 z-50 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      exportNoteToPDF(note, editor, settings.pdfOptions, settings.language);
                      setOpenPopover(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    Export as PDF (Print)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void exportNoteToDOCX(note);
                      setOpenPopover(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    Export as Word (.docx)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportNoteToHTML(note, editor, settings.language);
                      setOpenPopover(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    Export as HTML (.html)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportNoteToMarkdown(note);
                      setOpenPopover(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    Export as Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportNoteToTXT(note, editor);
                      setOpenPopover(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    Export as Text (.txt)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Document Details & Metadata Popover (Moved off the minimal paper sheet) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'docInfo' ? null : 'docInfo')}
              className={btnCls(openPopover === 'docInfo' || note.isPinned || note.isFavorite)}
              title="Note Details, Tags, Pin & Favorite"
            >
              <Star className={`w-3.5 h-3.5 ${note.isFavorite ? 'text-amber-500 fill-current' : ''}`} />
            </button>
            {openPopover === 'docInfo' && (
              <div
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1.5 w-72 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-3 z-50 text-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                    Document Details
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => togglePin(note.id)}
                      className={`px-2 py-1 rounded-md flex items-center gap-1 text-[11px] ${
                        note.isPinned
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 font-medium'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500'
                      }`}
                    >
                      <Pin className="w-3 h-3" /> {note.isPinned ? 'Pinned' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(note.id)}
                      className={`px-2 py-1 rounded-md flex items-center gap-1 text-[11px] ${
                        note.isFavorite
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 font-medium'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500'
                      }`}
                    >
                      <Star className={`w-3 h-3 ${note.isFavorite ? 'fill-current' : ''}`} /> Fav
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-neutral-400 mb-1">Icon & Subtitle</div>
                  <div className="flex items-center gap-1 flex-wrap mb-1.5">
                    {NOTE_ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => updateNote(note.id, { icon: ic })}
                        className={`w-6 h-6 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-sm ${
                          note.icon === ic ? 'bg-blue-50 dark:bg-blue-950/40 ring-1 ring-blue-400' : ''
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={note.subtitle}
                    onChange={(e) => updateNote(note.id, { subtitle: e.target.value })}
                    placeholder={t.subtitlePlaceholder}
                    className="w-full px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none"
                  />
                </div>

                <div>
                  <div className="text-[11px] text-neutral-400 mb-1">Tags</div>
                  <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                    {note.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() =>
                            updateNote(note.id, { tags: note.tags.filter((tItem) => tItem !== tag) })
                          }
                          className="text-neutral-400 hover:text-red-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = newTag.trim();
                      if (!clean || note.tags.includes(clean)) {
                        setNewTag('');
                        return;
                      }
                      updateNote(note.id, { tags: [...note.tags, clean] });
                      setNewTag('');
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      placeholder={t.addTagPlaceholder}
                      className="flex-1 px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>

                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-[11px] text-neutral-500 tabular-nums">
                  <span>{currentFolder ? `${currentFolder.icon} ${currentFolder.name}` : 'All Notes'}</span>
                  <span>
                    {wordCount} {t.words}
                    {note.floatingImages.length > 0 ? ` · ${note.floatingImages.length} ${t.diagrams}` : ''}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'more' ? null : 'more')}
              className={btnCls(openPopover === 'more')}
              title="More document options"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            {openPopover === 'more' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1.5 w-52 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-1.5 z-50 text-xs space-y-1"
              >
                <div className="px-2 py-1 text-[11px] font-semibold text-neutral-400">{t.pageWidth}</div>
                <div className="grid grid-cols-2 gap-1 px-1 pb-1">
                  {(['narrow', 'centered', 'wide', 'full'] as PageWidthMode[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        updateNote(note.id, { pageWidth: w });
                        setOpenPopover(null);
                      }}
                      className={`px-2 py-1 rounded capitalize text-left ${
                        note.pageWidth === w
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 font-semibold'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenTemplatesModal();
                      setOpenPopover(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <FileText className="w-3.5 h-3.5" /> {t.insertTemplate}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenConvertTableModal();
                      setOpenPopover(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <Table2 className="w-3.5 h-3.5" /> {t.convertTextTable}
                  </button>
                  {onToggleLectureMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleLectureMode();
                        setOpenPopover(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <Mic className="w-3.5 h-3.5 text-emerald-600" />
                      {lectureModeActive ? 'Hide Lecture Bar' : t.lectureMode}
                    </button>
                  )}
                  {onPastePlainText && (
                    <button
                      type="button"
                      onClick={() => {
                        onPastePlainText();
                        setOpenPopover(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" /> Paste Plain Text
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenVersionHistory();
                      setOpenPopover(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <History className="w-3.5 h-3.5" /> {t.versionHistory}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDistractionFree(!distractionFree);
                      setOpenPopover(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {distractionFree ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    {distractionFree ? t.exitFocusMode : t.distractionFree}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      toggleRibbon();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <PanelTopClose className="w-3.5 h-3.5" />
                    <span>{t.hideRibbon}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleRibbon}
            className={btnCls(false)}
            title={`${t.hideRibbon} (${(() => {
              const cmd = settings.commandShortcuts?.find((c) => c.id === 'toggleRibbon');
              return cmd ? formatKeyCombo(cmd.keyCombo) : 'Ctrl+Alt+R';
            })()})`}
            aria-label={t.hideRibbon}
          >
            <PanelTopClose className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
