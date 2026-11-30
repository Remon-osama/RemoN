import type { Editor } from '@tiptap/react';
import {
  Bold,
  Highlighter,
  Italic,
  Layers,
  Link as LinkIcon,
  MessageSquarePlus,
  Paintbrush,
  Palette,
  Sparkles,
  Underline as UnderlineIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CopiedFormatStyle } from '../types/remonote';
import {
  formatKeyCombo,
  SECONDARY_HIGHLIGHT_COMBO,
  SECONDARY_TEXT_COLOR_COMBO,
} from '../utils/shortcuts';

interface Props {
  editor: Editor;
  noteId: string;
  onCopyFormat: () => void;
  formatPainterActive: boolean;
  onAddComment: (quote: string, commentText: string) => void;
  onAskAi?: () => void;
  onGenerateFlashcard?: () => void;
  copiedStyle?: CopiedFormatStyle | null;
}

const QUICK_TEXT_COLORS = [
  { label: 'Default', color: 'inherit' },
  { label: 'Blue', color: '#2563EB' },
  { label: 'Red', color: '#DC2626' },
  { label: 'Green', color: '#059669' },
  { label: 'Violet', color: '#7C3AED' },
  { label: 'Amber', color: '#D97706' },
];

const QUICK_HIGHLIGHTS = [
  { label: 'None', color: 'none' },
  { label: 'Yellow', color: '#FEF08A' },
  { label: 'Green', color: '#BBF7D0' },
  { label: 'Blue', color: '#BFDBFE' },
  { label: 'Rose', color: '#FECDD3' },
];

export function FloatingSelectionToolbar({
  editor,
  onCopyFormat,
  formatPainterActive,
  onAddComment,
  onAskAi,
  onGenerateFlashcard,
}: Props) {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const [openMenu, setOpenMenu] = useState<'color' | 'highlight' | 'link' | 'comment' | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [commentText, setCommentText] = useState('');
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!coords && !openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && barRef.current?.contains(target)) return;
      setOpenMenu(null);
      if (target && !editor.view.dom.contains(target)) {
        setCoords(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openMenu) setOpenMenu(null);
        else setCoords(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [coords, openMenu, editor]);

  useEffect(() => {
    const updatePosition = () => {
      const { state, view } = editor;
      if (state.selection.empty || !editor.isFocused) {
        if (!openMenu) setCoords(null);
        return;
      }

      try {
        const fromCoords = view.coordsAtPos(state.selection.from);
        const toCoords = view.coordsAtPos(state.selection.to);
        const midX = (fromCoords.left + toCoords.right) / 2;
        const clampedX = Math.max(180, Math.min(window.innerWidth - 180, midX));
        // Place cleanly above selection; if near top of viewport, place cleanly below selection so text is never covered
        const topAbove = fromCoords.top - 48;
        const top = topAbove > 64 ? topAbove : toCoords.bottom + 10;
        setCoords({ top, left: clampedX });
      } catch {
        setCoords(null);
      }
    };

    editor.on('selectionUpdate', updatePosition);
    editor.on('focus', updatePosition);
    const onBlur = () => {
      setTimeout(() => {
        if (!editor.isFocused && !openMenu) setCoords(null);
      }, 150);
    };
    editor.on('blur', onBlur);

    return () => {
      editor.off('selectionUpdate', updatePosition);
      editor.off('focus', updatePosition);
      editor.off('blur', onBlur);
    };
  }, [editor, openMenu]);

  if (!coords) return null;

  const selectedText = editor.state.doc.textBetween(
    editor.state.selection.from,
    editor.state.selection.to,
    ' '
  );

  if (!selectedText.trim() && !openMenu) return null;

  return (
    <div
      ref={barRef}
      style={{ top: coords.top, left: coords.left, transform: 'translateX(-50%)' }}
      className="no-print fixed z-40 flex flex-col items-center gap-1.5"
      onMouseDown={(e) => {
        // Keep editor selection intact while interacting with buttons
        if (!(e.target instanceof HTMLInputElement)) {
          e.preventDefault();
        }
      }}
    >
      <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-white dark:bg-[#1E2128] border border-neutral-200 dark:border-neutral-700 shadow-lg text-neutral-700 dark:text-neutral-200">
        {/* Block/Heading Switch */}
        <select
          value={
            editor.isActive('heading', { level: 1 })
              ? '1'
              : editor.isActive('heading', { level: 2 })
                ? '2'
                : editor.isActive('heading', { level: 3 })
                  ? '3'
                  : 'p'
          }
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'p') editor.chain().focus().setParagraph().run();
            else editor.chain().focus().setHeading({ level: Number(v) as 1 | 2 | 3 }).run();
          }}
          className="h-6 px-1 text-[11px] rounded bg-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800 focus:outline-none cursor-pointer"
          title="Heading"
        >
          <option value="p">Text</option>
          <option value="1">H1</option>
          <option value="2">H2</option>
          <option value="3">H3</option>
        </select>

        <div className="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-0.5" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-1 rounded ${editor.isActive('bold') ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
          title="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-1 rounded ${editor.isActive('italic') ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
          title="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`p-1 rounded ${editor.isActive('underline') ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
          title="Underline"
        >
          <UnderlineIcon className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-0.5" />

        <div className="relative group/ftc">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'color' ? null : 'color')}
            className={`p-1 rounded ${openMenu === 'color' ? 'bg-neutral-100 dark:bg-neutral-800' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
            title={`Text color (${formatKeyCombo(SECONDARY_TEXT_COLOR_COMBO)})`}
          >
            <Palette className="w-3.5 h-3.5" />
          </button>
          <span className="pointer-events-none opacity-0 group-hover/ftc:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-50 px-2 py-0.5 rounded bg-neutral-900 dark:bg-neutral-800 text-white text-[10px] font-medium whitespace-nowrap shadow-md">
            {formatKeyCombo(SECONDARY_TEXT_COLOR_COMBO)}
          </span>
        </div>

        <div className="relative group/fhl">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'highlight' ? null : 'highlight')}
            className={`p-1 rounded ${openMenu === 'highlight' ? 'bg-neutral-100 dark:bg-neutral-800' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
            title={`Highlight color (${formatKeyCombo(SECONDARY_HIGHLIGHT_COMBO)})`}
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <span className="pointer-events-none opacity-0 group-hover/fhl:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-50 px-2 py-0.5 rounded bg-neutral-900 dark:bg-neutral-800 text-white text-[10px] font-medium whitespace-nowrap shadow-md">
            {formatKeyCombo(SECONDARY_HIGHLIGHT_COMBO)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setLinkUrl(editor.getAttributes('link').href || '');
            setOpenMenu(openMenu === 'link' ? null : 'link');
          }}
          className={`p-1 rounded ${editor.isActive('link') ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
          title="Insert link"
        >
          <LinkIcon className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setCommentText('');
            setOpenMenu(openMenu === 'comment' ? null : 'comment');
          }}
          className={`p-1 rounded ${openMenu === 'comment' ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
          title="Add anchored comment"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onCopyFormat}
          className={`p-1 rounded ${formatPainterActive ? 'bg-blue-600 text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
          title="Copy formatting (Format Painter)"
        >
          <Paintbrush className="w-3.5 h-3.5" />
        </button>

        {(onAskAi || onGenerateFlashcard) && (
          <div className="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-0.5" />
        )}

        {onAskAi && (
          <button
            type="button"
            onClick={onAskAi}
            className="px-1.5 py-1 rounded text-[11px] font-medium flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 whitespace-nowrap"
            title="Ask Gemini AI about selection (Alt+G)"
          >
            <Sparkles className="w-3 h-3" /> Ask AI
          </button>
        )}

        {onGenerateFlashcard && (
          <button
            type="button"
            onClick={onGenerateFlashcard}
            className="px-1.5 py-1 rounded text-[11px] font-medium flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
            title="Generate Medical Flashcard with AI (Alt+F)"
          >
            <Layers className="w-3 h-3" /> Flashcard
          </button>
        )}
      </div>

      {/* Sub-popovers */}
      {openMenu === 'color' && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E2128] border border-neutral-200 dark:border-neutral-700 shadow-lg">
          {QUICK_TEXT_COLORS.map((c) => {
            const currentColor = editor.getAttributes('textStyle').color as string | undefined;
            const isSelected =
              c.color === 'inherit' ? !currentColor : currentColor === c.color;
            return (
              <button
                key={c.label}
                type="button"
                onClick={() => {
                  if (c.color === 'inherit') editor.chain().focus().unsetColor().run();
                  else editor.chain().focus().setColor(c.color).run();
                  setOpenMenu(null);
                }}
                title={c.label}
                className={`w-5 h-5 rounded-full border border-neutral-300 dark:border-neutral-600 flex items-center justify-center text-[10px] font-bold ${
                  isSelected ? 'ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-[#1E2128]' : ''
                }`}
                style={{ color: c.color === 'inherit' ? undefined : c.color }}
              >
                A
              </button>
            );
          })}
        </div>
      )}

      {openMenu === 'highlight' && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E2128] border border-neutral-200 dark:border-neutral-700 shadow-lg">
          {QUICK_HIGHLIGHTS.map((c) => {
            const currentHl = editor.getAttributes('highlight').color as string | undefined;
            const isSelected =
              c.color === 'none'
                ? !editor.isActive('highlight')
                : editor.isActive('highlight') && currentHl === c.color;
            return (
              <button
                key={c.label}
                type="button"
                onClick={() => {
                  if (c.color === 'none') editor.chain().focus().unsetHighlight().run();
                  else editor.chain().focus().setHighlight({ color: c.color }).run();
                  setOpenMenu(null);
                }}
                title={c.label}
                className={`w-5 h-5 rounded border border-neutral-300 dark:border-neutral-600 ${
                  isSelected ? 'ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-[#1E2128]' : ''
                }`}
                style={{ background: c.color === 'none' ? 'transparent' : c.color }}
              >
                {c.color === 'none' ? '×' : ''}
              </button>
            );
          })}
        </div>
      )}

      {openMenu === 'link' && (
        <form
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white dark:bg-[#1E2128] border border-neutral-200 dark:border-neutral-700 shadow-lg"
          onSubmit={(e) => {
            e.preventDefault();
            if (linkUrl.trim()) {
              editor.chain().focus().setLink({ href: linkUrl.trim() }).run();
            } else {
              editor.chain().focus().unsetLink().run();
            }
            setOpenMenu(null);
          }}
        >
          <input
            autoFocus
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
            className="w-44 px-2 py-1 text-xs rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14161A]"
          />
          <button
            type="submit"
            className="px-2 py-1 text-xs rounded bg-blue-600 text-white hover:bg-blue-700"
          >
            Apply
          </button>
        </form>
      )}

      {openMenu === 'comment' && (
        <form
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white dark:bg-[#1E2128] border border-neutral-200 dark:border-neutral-700 shadow-lg"
          onSubmit={(e) => {
            e.preventDefault();
            if (!commentText.trim()) return;
            onAddComment(selectedText.slice(0, 120), commentText.trim());
            setCommentText('');
            setOpenMenu(null);
          }}
        >
          <input
            autoFocus
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Write study comment or reminder..."
            className="w-56 px-2 py-1 text-xs rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14161A]"
          />
          <button
            type="submit"
            className="px-2 py-1 text-xs rounded bg-amber-600 text-white hover:bg-amber-700"
          >
            Save
          </button>
        </form>
      )}
    </div>
  );
}
