import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { Columns2, Columns3, Columns4, Trash2 } from 'lucide-react';
import React, { useRef } from 'react';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    columnBreak: {
      insertColumnBreak: () => ReturnType;
    };
    columnSection: {
      insertColumnSection: (cols?: 2 | 3 | 4, gap?: number) => ReturnType;
      wrapSelectionInColumns: (cols?: 2 | 3 | 4, gap?: number) => ReturnType;
    };
  }
}

export const ColumnBreakExtension = Node.create({
  name: 'columnBreak',
  group: 'block',
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: 'div[data-column-break]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-column-break': 'true',
        class: 'rn-column-break',
      }),
    ];
  },

  addCommands() {
    return {
      insertColumnBreak:
        () =>
        ({ commands }) =>
          commands.insertContent([{ type: this.name }, { type: 'paragraph' }]),
    };
  },

  addKeyboardShortcuts() {
    return {
      'Mod-Shift-Enter': () => this.editor.commands.insertColumnBreak(),
    };
  },
});

export const ColumnPaneExtension = Node.create({
  name: 'columnPane',
  content: 'block+',
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-type="column-pane"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'column-pane',
        class: 'rn-column-pane',
      }),
      0,
    ];
  },
});

function defaultWidths(cols: number): number[] {
  const base = Math.floor(100 / cols);
  const arr = Array.from({ length: cols }, () => base);
  arr[0] += 100 - base * cols;
  return arr;
}

const ColumnSectionView: React.FC<any> = ({ node, updateAttributes, editor, getPos }) => {
  const cols = Math.min(4, Math.max(2, Number(node.attrs.columns) || 2)) as 2 | 3 | 4;
  const gap = Number(node.attrs.columnGap) || 24;
  const widths: number[] =
    Array.isArray(node.attrs.columnWidths) && node.attrs.columnWidths.length === cols
      ? node.attrs.columnWidths
      : defaultWidths(cols);

  const wrapperRef = useRef<HTMLDivElement>(null);

  const startResizeDivider = (dividerIdx: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const container = wrapperRef.current;
    if (!container) return;
    const totalW = Math.max(200, container.getBoundingClientRect().width - gap * (cols - 1));
    const startX = e.clientX;
    const orig = [...widths];

    const onMove = (mv: MouseEvent) => {
      const dxPct = ((mv.clientX - startX) / totalW) * 100;
      const minPct = 15;
      const pairSum = orig[dividerIdx] + orig[dividerIdx + 1];
      const nextLeft = Math.max(minPct, Math.min(pairSum - minPct, Math.round(orig[dividerIdx] + dxPct)));
      const nextRight = pairSum - nextLeft;
      const next = [...orig];
      next[dividerIdx] = nextLeft;
      next[dividerIdx + 1] = nextRight;
      updateAttributes({ columnWidths: next });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const changeColumnCount = (targetCols: 2 | 3 | 4) => {
    const pos = typeof getPos === 'function' ? getPos() : null;
    if (pos === null || pos === undefined) return;
    const currentChildren: any[] = [];
    node.forEach((child: any) => currentChildren.push(child.toJSON()));

    let nextPanes = [...currentChildren];
    if (targetCols > nextPanes.length) {
      while (nextPanes.length < targetCols) {
        nextPanes.push({ type: 'columnPane', content: [{ type: 'paragraph' }] });
      }
    } else if (targetCols < nextPanes.length) {
      const kept = nextPanes.slice(0, targetCols);
      const overflowContent = nextPanes.slice(targetCols).flatMap((p) => p.content || []);
      kept[targetCols - 1] = {
        ...kept[targetCols - 1],
        content: [...(kept[targetCols - 1].content || []), ...overflowContent],
      };
      nextPanes = kept;
    }

    editor
      .chain()
      .focus()
      .insertContentAt(
        { from: pos, to: pos + node.nodeSize },
        {
          type: 'columnSection',
          attrs: {
            columns: targetCols,
            columnGap: gap,
            columnWidths: defaultWidths(targetCols),
          },
          content: nextPanes,
        }
      )
      .run();
  };

  const unwrapSection = () => {
    const pos = typeof getPos === 'function' ? getPos() : null;
    if (pos === null || pos === undefined) return;
    const blocks: any[] = [];
    node.forEach((pane: any) => {
      pane.forEach((blk: any) => blocks.push(blk.toJSON()));
    });
    editor
      .chain()
      .focus()
      .insertContentAt(
        { from: pos, to: pos + node.nodeSize },
        blocks.length ? blocks : [{ type: 'paragraph' }]
      )
      .run();
  };

  const templateCols = widths.map((w) => `minmax(0, ${w}fr)`).join(' ');

  return (
    <NodeViewWrapper
      ref={wrapperRef}
      data-type="column-section"
      className="rn-column-section group relative"
      style={
        {
          '--rn-sec-cols': templateCols,
          '--rn-sec-gap': `${gap}px`,
        } as React.CSSProperties
      }
    >
      {editor.isEditable && (
        <div
          contentEditable={false}
          className="no-print opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute -top-7 right-0 z-20 flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white/95 dark:bg-[#1E2128]/95 shadow-sm text-[10px] text-neutral-600 dark:text-neutral-300"
        >
          <span className="text-neutral-400 px-1 tabular-nums">{widths.join('% / ')}%</span>
          <button
            type="button"
            onClick={() => changeColumnCount(2)}
            className={`p-1 rounded ${cols === 2 ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
            title="2 Columns"
          >
            <Columns2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => changeColumnCount(3)}
            className={`p-1 rounded ${cols === 3 ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
            title="3 Columns"
          >
            <Columns3 className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => changeColumnCount(4)}
            className={`p-1 rounded ${cols === 4 ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
            title="4 Columns"
          >
            <Columns4 className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={unwrapSection}
            className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/30 text-red-500"
            title="Remove column layout (keep text)"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Draggable column width dividers */}
      {editor.isEditable &&
        widths.slice(0, -1).map((_, idx) => {
          const cumulativePct = widths.slice(0, idx + 1).reduce((a, b) => a + b, 0);
          return (
            <div
              key={idx}
              contentEditable={false}
              onMouseDown={(e) => startResizeDivider(idx, e)}
              title="Drag to adjust column widths"
              style={{ left: `calc(${cumulativePct}% - 3px)` }}
              className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute top-1 bottom-1 w-1.5 cursor-col-resize rounded-full bg-blue-400/50 hover:bg-blue-500 z-10"
            />
          );
        })}

      <style>{`[data-node-view-wrapper].rn-column-section [data-node-view-content] { display: grid; grid-template-columns: var(--rn-sec-cols); gap: var(--rn-sec-gap); align-items: start; }`}</style>
      <NodeViewContent className="rn-column-section-content" />
    </NodeViewWrapper>
  );
};

export const ColumnSectionExtension = Node.create({
  name: 'columnSection',
  group: 'block',
  content: 'columnPane+',
  defining: true,

  addAttributes() {
    return {
      columns: {
        default: 2,
        parseHTML: (el: HTMLElement) => Number(el.getAttribute('data-columns')) || 2,
        renderHTML: (attrs) => ({ 'data-columns': attrs.columns }),
      },
      columnGap: {
        default: 24,
        parseHTML: (el: HTMLElement) => Number(el.getAttribute('data-column-gap')) || 24,
        renderHTML: (attrs) => ({ 'data-column-gap': attrs.columnGap }),
      },
      columnWidths: {
        default: [50, 50],
        parseHTML: (el: HTMLElement) => {
          const raw = el.getAttribute('data-column-widths');
          if (!raw) return null;
          try {
            return JSON.parse(raw);
          } catch {
            return null;
          }
        },
        renderHTML: (attrs) => ({
          'data-column-widths': JSON.stringify(attrs.columnWidths || defaultWidths(attrs.columns || 2)),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="column-section"]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const cols = Number(node.attrs.columns) || 2;
    const widths: number[] = Array.isArray(node.attrs.columnWidths)
      ? node.attrs.columnWidths
      : defaultWidths(cols);
    const gap = Number(node.attrs.columnGap) || 24;
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'column-section',
        class: 'rn-column-section',
        style: `display: grid; grid-template-columns: ${widths.map((w) => `minmax(0, ${w}fr)`).join(' ')}; gap: ${gap}px;`,
      }),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ColumnSectionView);
  },

  addCommands() {
    return {
      insertColumnSection:
        (cols = 2, gap = 24) =>
        ({ commands }) => {
          const panes = Array.from({ length: cols }, (_, i) => ({
            type: 'columnPane',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: `Column ${i + 1}` }] }],
          }));
          return commands.insertContent([
            {
              type: this.name,
              attrs: {
                columns: cols,
                columnGap: gap,
                columnWidths: defaultWidths(cols),
              },
              content: panes,
            },
            { type: 'paragraph' },
          ]);
        },
      wrapSelectionInColumns:
        (cols = 2, gap = 24) =>
        ({ state, commands }) => {
          const { from, to, empty } = state.selection;
          if (empty) {
            return commands.insertColumnSection(cols, gap);
          }
          const slice = state.doc.slice(from, to);
          const blocks: any[] = [];
          slice.content.forEach((n) => {
            if (n.type.name === 'columnSection') {
              n.forEach((pane) => pane.forEach((inner) => blocks.push(inner.toJSON())));
            } else {
              blocks.push(n.toJSON());
            }
          });
          if (blocks.length === 0) {
            return commands.insertColumnSection(cols, gap);
          }

          // Distribute selected blocks cleanly across `cols` panes
          const paneContents: any[][] = Array.from({ length: cols }, () => []);
          blocks.forEach((blk, idx) => {
            const targetPane = Math.min(cols - 1, Math.floor((idx * cols) / Math.max(1, blocks.length)));
            paneContents[targetPane].push(blk);
          });
          const panes = paneContents.map((items) => ({
            type: 'columnPane',
            content: items.length ? items : [{ type: 'paragraph' }],
          }));

          return commands.insertContentAt(
            { from, to },
            {
              type: this.name,
              attrs: {
                columns: cols,
                columnGap: gap,
                columnWidths: defaultWidths(cols),
              },
              content: panes,
            }
          );
        },
    };
  },
});
