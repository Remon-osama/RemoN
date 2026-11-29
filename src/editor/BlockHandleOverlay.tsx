import type { Editor } from '@tiptap/react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Pilcrow,
  Plus,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

interface BlockHandleOverlayProps {
  editor: Editor;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

interface HoveredBlock {
  pos: number;
  nodeSize: number;
  top: number;
  nodeType: string;
}

export const BlockHandleOverlay: React.FC<BlockHandleOverlayProps> = ({ editor, containerRef }) => {
  const [hovered, setHovered] = useState<HoveredBlock | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const draggingPosRef = useRef<number | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (menuOpen) return;
      const pmEl = container.querySelector('.ProseMirror');
      if (!pmEl) return;

      const children = Array.from(pmEl.children) as HTMLElement[];
      const containerRect = container.getBoundingClientRect();
      let matched: HTMLElement | null = null;

      for (const child of children) {
        if (child.classList.contains('rn-collapsed-node')) continue;
        const rect = child.getBoundingClientRect();
        if (e.clientY >= rect.top - 4 && e.clientY <= rect.bottom + 4) {
          matched = child;
          break;
        }
      }

      if (!matched) {
        setHovered(null);
        return;
      }

      try {
        const domPos = editor.view.posAtDOM(matched, 0);
        const resolved = editor.state.doc.resolve(domPos);
        const topLevelDepth = resolved.depth >= 1 ? 1 : 0;
        const pos = topLevelDepth === 1 ? resolved.before(1) : 0;
        const node = editor.state.doc.nodeAt(pos);
        if (!node) return;

        const rect = matched.getBoundingClientRect();
        setHovered({
          pos,
          nodeSize: node.nodeSize,
          top: rect.top - containerRect.top,
          nodeType: node.type.name,
        });
      } catch {
        // Ignore transient DOM mapping misses
      }
    };

    const handleMouseLeave = () => {
      if (!menuOpen) setHovered(null);
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [editor, containerRef, menuOpen]);

  if (!hovered) return null;

  const moveBlock = (direction: 'up' | 'down') => {
    const { doc, tr } = editor.state;
    const node = doc.nodeAt(hovered.pos);
    if (!node) return;

    const blocks: Array<{ pos: number; size: number; json: Record<string, unknown> }> = [];
    doc.forEach((n, p) => {
      blocks.push({ pos: p, size: n.nodeSize, json: n.toJSON() });
    });

    const idx = blocks.findIndex((b) => b.pos === hovered.pos);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= blocks.length) return;

    const a = blocks[idx];
    const b = blocks[targetIdx];
    const minPos = Math.min(a.pos, b.pos);
    const maxEnd = Math.max(a.pos + a.size, b.pos + b.size);

    const first = direction === 'up' ? a.json : b.json;
    const second = direction === 'up' ? b.json : a.json;

    const schema = editor.schema;
    const node1 = schema.nodeFromJSON(first);
    const node2 = schema.nodeFromJSON(second);
    tr.replaceWith(minPos, maxEnd, [node1, node2]);
    editor.view.dispatch(tr);
    setMenuOpen(false);
    setHovered(null);
  };

  const duplicateBlock = () => {
    const node = editor.state.doc.nodeAt(hovered.pos);
    if (!node) return;
    const insertAt = hovered.pos + hovered.nodeSize;
    editor.chain().focus().insertContentAt(insertAt, node.toJSON()).run();
    setMenuOpen(false);
  };

  const copyBlock = () => {
    const node = editor.state.doc.nodeAt(hovered.pos);
    if (!node) return;
    const text = node.textContent || '';
    if (navigator.clipboard && 'writeText' in navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    try {
      sessionStorage.setItem('remonote-copied-block', JSON.stringify(node.toJSON()));
    } catch {
      // ignore storage quota errors
    }
    setMenuOpen(false);
  };

  const deleteBlock = () => {
    editor
      .chain()
      .focus()
      .deleteRange({ from: hovered.pos, to: hovered.pos + hovered.nodeSize })
      .run();
    setMenuOpen(false);
    setHovered(null);
  };

  const insertParagraphBelow = () => {
    const insertAt = hovered.pos + hovered.nodeSize;
    editor.chain().focus().insertContentAt(insertAt, { type: 'paragraph' }).setTextSelection(insertAt + 1).run();
    setMenuOpen(false);
  };

  const turnInto = (type: string, attrs?: Record<string, unknown>) => {
    const node = editor.state.doc.nodeAt(hovered.pos);
    if (!node) return;
    const selPos = Math.min(editor.state.doc.content.size, hovered.pos + 1);
    const chain = editor.chain().focus().setTextSelection(selPos);
    if (type === 'paragraph') chain.setParagraph().run();
    else if (type === 'heading') chain.setHeading({ level: (attrs?.level as 1 | 2 | 3) || 2 }).run();
    else if (type === 'bulletList') chain.toggleBulletList().run();
    else if (type === 'orderedList') chain.toggleOrderedList().run();
    else if (type === 'taskList') chain.toggleTaskList().run();
    setMenuOpen(false);
  };

  return (
    <div
      style={{ top: Math.max(4, hovered.top) }}
      className="no-print absolute left-2 z-20 flex items-center gap-0.5 select-none"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={insertParagraphBelow}
        title="Insert block below"
        className="w-5 h-6 flex items-center justify-center rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-700/60 transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
      <div className="relative">
        <button
          type="button"
          draggable
          onDragStart={(e) => {
            draggingPosRef.current = hovered.pos;
            e.dataTransfer.setData('application/x-remonote-block', String(hovered.pos));
            const node = editor.state.doc.nodeAt(hovered.pos);
            if (node) {
              e.dataTransfer.setData('application/x-remonote-block-json', JSON.stringify(node.toJSON()));
              e.dataTransfer.setData('text/plain', node.textContent || '');
            }
            e.dataTransfer.effectAllowed = 'copyMove';
          }}
          onClick={() => setMenuOpen((v) => !v)}
          title="Click for block actions or drag (even across split screen)"
          className="w-5 h-6 flex items-center justify-center rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-700/60 cursor-grab active:cursor-grabbing transition-colors"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>

        {menuOpen && (
          <div className="absolute left-0 top-7 w-48 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-xl p-1 z-40 text-xs">
            <button
              type="button"
              onClick={() => moveBlock('up')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <ArrowUp className="w-3.5 h-3.5" /> Move Up
            </button>
            <button
              type="button"
              onClick={() => moveBlock('down')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <ArrowDown className="w-3.5 h-3.5" /> Move Down
            </button>
            <button
              type="button"
              onClick={copyBlock}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Block
            </button>
            <button
              type="button"
              onClick={duplicateBlock}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <Copy className="w-3.5 h-3.5" /> Duplicate Block
            </button>
            <div className="my-1 border-t border-neutral-200 dark:border-neutral-700" />
            <div className="px-2.5 py-1 text-[10px] font-semibold text-neutral-400">Turn into</div>
            <button
              type="button"
              onClick={() => turnInto('paragraph')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <Pilcrow className="w-3.5 h-3.5" /> Text Paragraph
            </button>
            <button
              type="button"
              onClick={() => turnInto('heading', { level: 1 })}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <Heading1 className="w-3.5 h-3.5" /> Heading 1
            </button>
            <button
              type="button"
              onClick={() => turnInto('heading', { level: 2 })}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <Heading2 className="w-3.5 h-3.5" /> Heading 2
            </button>
            <button
              type="button"
              onClick={() => turnInto('heading', { level: 3 })}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <Heading3 className="w-3.5 h-3.5" /> Heading 3
            </button>
            <button
              type="button"
              onClick={() => turnInto('bulletList')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <List className="w-3.5 h-3.5" /> Bullet List
            </button>
            <button
              type="button"
              onClick={() => turnInto('orderedList')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <ListOrdered className="w-3.5 h-3.5" /> Numbered List
            </button>
            <button
              type="button"
              onClick={() => turnInto('taskList')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
            >
              <CheckSquare className="w-3.5 h-3.5" /> Checklist
            </button>
            <div className="my-1 border-t border-neutral-200 dark:border-neutral-700" />
            <button
              type="button"
              onClick={deleteBlock}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Block
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
