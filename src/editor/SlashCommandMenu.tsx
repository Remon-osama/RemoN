import type { Editor } from '@tiptap/react';
import {
  CheckSquare,
  ChevronRightSquare,
  Code2,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Image as ImageIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Sigma,
  Sparkles,
  Table2,
  Type,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

export interface SlashItem {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  icon: React.ComponentType<{ className?: string }>;
  action: (
    editor: Editor,
    helpers: {
      onInsertImage: () => void;
      onOpenTemplates: () => void;
      onInsertTextBox?: () => void;
    }
  ) => void;
}

export const SLASH_ITEMS: SlashItem[] = [
  {
    id: 'h1',
    label: 'Heading 1',
    description: 'Large collapsible chapter heading',
    keywords: ['h1', 'title', 'chapter', 'heading'],
    icon: Heading1,
    action: (ed) => ed.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: 'h2',
    label: 'Heading 2',
    description: 'Medium collapsible section heading',
    keywords: ['h2', 'section', 'heading'],
    icon: Heading2,
    action: (ed) => ed.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: 'h3',
    label: 'Heading 3',
    description: 'Collapsible subsection heading',
    keywords: ['h3', 'sub', 'heading'],
    icon: Heading3,
    action: (ed) => ed.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: 'h4',
    label: 'Heading 4',
    description: 'Compact collapsible heading',
    keywords: ['h4', 'heading'],
    icon: Heading4,
    action: (ed) => ed.chain().focus().toggleHeading({ level: 4 }).run(),
  },
  {
    id: 'toggle-heading',
    label: 'Toggle Heading (Collapsed)',
    description: 'Insert a collapsible heading ready for study recall',
    keywords: ['toggle', 'collapse', 'recall', 'accordion'],
    icon: ChevronRightSquare,
    action: (ed) =>
      ed
        .chain()
        .focus()
        .insertContent({
          type: 'heading',
          attrs: { level: 2, collapsed: false },
          content: [{ type: 'text', text: 'Toggle Section' }],
        })
        .run(),
  },
  {
    id: 'bullet',
    label: 'Bullet List',
    description: 'Unordered list with Tab indentation',
    keywords: ['bullet', 'ul', 'list', 'points'],
    icon: List,
    action: (ed) => ed.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'numbered',
    label: 'Numbered List',
    description: 'Auto-numbered sequential list',
    keywords: ['numbered', 'ol', 'steps', 'order'],
    icon: ListOrdered,
    action: (ed) => ed.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'checklist',
    label: 'Checklist',
    description: 'Interactive study task checklist',
    keywords: ['check', 'todo', 'task', 'checklist'],
    icon: CheckSquare,
    action: (ed) => ed.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'callout',
    label: 'Clinical Callout',
    description: 'Pearl, Exam Tip, Warning, Pathophysiology, MOA',
    keywords: ['callout', 'pearl', 'tip', 'warning', 'box', 'important'],
    icon: Sparkles,
    action: (ed) =>
      ed
        .chain()
        .focus()
        .insertContent({
          type: 'callout',
          attrs: { calloutType: 'clinical-pearl', title: 'Clinical Pearl' },
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Key high-yield takeaway...' }] }],
        })
        .run(),
  },
  {
    id: 'table',
    label: 'Table',
    description: 'Comparison table (rows, columns, cell colors)',
    keywords: ['table', 'grid', 'compare'],
    icon: Table2,
    action: (ed) => ed.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: 'columns-2',
    label: '2-Column Section',
    description: 'Side-by-side resizable columns inside page',
    keywords: ['columns', '2 columns', 'split', 'layout'],
    icon: Table2,
    action: (ed) => ed.chain().focus().insertColumnSection(2, 24).run(),
  },
  {
    id: 'column-break',
    label: 'Column Break',
    description: 'Jump content to next page column (Mod+Shift+Enter)',
    keywords: ['column break', 'break', 'next column'],
    icon: Minus,
    action: (ed) => ed.chain().focus().insertColumnBreak().run(),
  },
  {
    id: 'equation',
    label: 'LaTeX Equation',
    description: 'Scientific & physiological formula block',
    keywords: ['math', 'equation', 'latex', 'formula'],
    icon: Sigma,
    action: (ed) =>
      ed
        .chain()
        .focus()
        .insertContent({
          type: 'mathBlock',
          attrs: { latex: 'MAP = CO \\times SVR' },
        })
        .run(),
  },
  {
    id: 'image',
    label: 'Free-Position Image',
    description: 'Insert movable, resizable diagram on canvas',
    keywords: ['image', 'diagram', 'photo', 'ecg', 'xray', 'imagen'],
    icon: ImageIcon,
    action: (_ed, { onInsertImage }) => onInsertImage(),
  },
  {
    id: 'textbox',
    label: 'Free-Position Text Box',
    description: 'Write anywhere on the page canvas (OneNote style)',
    keywords: ['textbox', 'free', 'sticky', 'note', 'cuadro', 'texto', 'libre'],
    icon: Type,
    action: (_ed, { onInsertTextBox }) => onInsertTextBox?.(),
  },
  {
    id: 'quote',
    label: 'Blockquote',
    description: 'Quoted reference or clinical statement',
    keywords: ['quote', 'blockquote', 'citation'],
    icon: Quote,
    action: (ed) => ed.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'code',
    label: 'Code Block',
    description: 'Monospace formula or pseudocode block',
    keywords: ['code', 'mono', 'pre'],
    icon: Code2,
    action: (ed) => ed.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: 'divider',
    label: 'Divider',
    description: 'Horizontal section separator',
    keywords: ['divider', 'hr', 'line'],
    icon: Minus,
    action: (ed) => ed.chain().focus().setHorizontalRule().run(),
  },
  {
    id: 'template',
    label: 'Medical Template',
    description: 'Insert Disease, Pharmacology, Case, or Anatomy template',
    keywords: ['template', 'disease', 'pharmacology', 'case', 'anatomy'],
    icon: FileText,
    action: (_ed, { onOpenTemplates }) => onOpenTemplates(),
  },
];

interface SlashCommandMenuProps {
  editor: Editor;
  position: { top: number; left: number };
  query: string;
  onClose: () => void;
  onInsertImage: () => void;
  onInsertTextBox: () => void;
  onOpenTemplates: () => void;
}

export const SlashCommandMenu: React.FC<SlashCommandMenuProps> = ({
  editor,
  position,
  query,
  onClose,
  onInsertImage,
  onInsertTextBox,
  onOpenTemplates,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SLASH_ITEMS;
    return SLASH_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q))
    );
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const executeItem = (item: SlashItem) => {
    // Delete the `/query` text right before cursor
    const { state } = editor;
    const { from } = state.selection;
    const deleteFrom = Math.max(0, from - query.length - 1);
    editor.chain().focus().deleteRange({ from: deleteFrom, to: from }).run();
    item.action(editor, { onInsertImage, onOpenTemplates, onInsertTextBox });
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter') {
        if (filtered[selectedIndex]) {
          e.preventDefault();
          e.stopPropagation();
          executeItem(filtered[selectedIndex]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [filtered, selectedIndex, query]);

  return (
    <div
      style={{ top: position.top, left: position.left }}
      className="fixed z-50 w-76 max-h-80 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-xl p-1.5"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="px-2.5 py-1 text-[11px] font-medium text-neutral-400 dark:text-neutral-500 flex items-center justify-between">
        <span>Insert block</span>
        <span className="font-mono">{query ? `/${query}` : '/'}</span>
      </div>
      {filtered.length === 0 ? (
        <div className="px-3 py-4 text-xs text-neutral-500 text-center">No matching blocks</div>
      ) : (
        filtered.map((item, idx) => {
          const Icon = item.icon;
          const active = idx === selectedIndex;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => executeItem(item)}
              onMouseEnter={() => setSelectedIndex(idx)}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                active
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                  : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <div className="w-7 h-7 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 flex items-center justify-center shrink-0">
                <Icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{item.label}</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {item.description}
                </div>
              </div>
            </button>
          );
        })
      )}
    </div>
  );
};
