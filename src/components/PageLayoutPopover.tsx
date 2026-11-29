import type { Editor } from '@tiptap/react';
import {
  Columns2,
  Columns3,
  Columns4,
  FileText,
  RectangleHorizontal,
  RectangleVertical,
  SplitSquareHorizontal,
} from 'lucide-react';
import React, { useState } from 'react';
import { DEFAULT_PAGE_LAYOUT } from '../data/seedData';
import type { Note, NotePageLayout, PageWidthMode } from '../types/remonote';

interface PageLayoutPopoverProps {
  editor: Editor;
  note: Note;
  onUpdateLayout: (layout: NotePageLayout) => void;
  onUpdatePageWidth: (pageWidth: PageWidthMode) => void;
  onUpdateMargins: (pageMarginX: number, pageMarginY: number) => void;
  onClose: () => void;
}

export const PageLayoutPopover: React.FC<PageLayoutPopoverProps> = ({
  editor,
  note,
  onUpdateLayout,
  onUpdatePageWidth,
  onUpdateMargins,
  onClose,
}) => {
  const layout: NotePageLayout = note.pageLayout || DEFAULT_PAGE_LAYOUT;
  const [applyScope, setApplyScope] = useState<'document' | 'selection'>(
    !editor.state.selection.empty ? 'selection' : 'document'
  );

  const handleSetColumns = (cols: 1 | 2 | 3 | 4) => {
    if (applyScope === 'selection' && cols !== 1) {
      editor.chain().focus().wrapSelectionInColumns(cols, layout.columnGap).run();
      onClose();
      return;
    }
    const equal = Math.floor(100 / cols);
    const widths = Array.from({ length: cols }, () => equal);
    widths[0] += 100 - equal * cols;
    onUpdateLayout({
      ...layout,
      columns: cols,
      columnWidths: widths,
    });
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="w-80 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-3 z-50 text-xs space-y-3"
    >
      <div className="flex items-center justify-between pb-1.5 border-b border-neutral-100 dark:border-neutral-800">
        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
          Page Layout
        </span>
        <span className="text-[10px] text-neutral-400">
          {layout.orientation === 'landscape' ? 'Horizontal' : 'Vertical'} · {layout.columns} col
        </span>
      </div>

      {/* Orientation */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-neutral-500">Page Orientation</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onUpdateLayout({ ...layout, orientation: 'portrait' })}
            className={`px-2.5 py-2 rounded-lg border flex items-center justify-center gap-1.5 font-medium transition-colors ${
              layout.orientation === 'portrait'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            <RectangleVertical className="w-3.5 h-3.5" />
            Vertical
          </button>
          <button
            type="button"
            onClick={() => onUpdateLayout({ ...layout, orientation: 'landscape' })}
            className={`px-2.5 py-2 rounded-lg border flex items-center justify-center gap-1.5 font-medium transition-colors ${
              layout.orientation === 'landscape'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            <RectangleHorizontal className="w-3.5 h-3.5" />
            Horizontal
          </button>
        </div>
      </div>

      {/* Columns */}
      <div className="space-y-1.5 pt-2 border-t border-neutral-100 dark:border-neutral-800">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-neutral-500">Columns</span>
          <div className="flex items-center rounded-md bg-neutral-100 dark:bg-neutral-900 p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setApplyScope('document')}
              className={`px-2 py-0.5 rounded ${
                applyScope === 'document'
                  ? 'bg-white dark:bg-[#232730] text-blue-600 font-medium shadow-xs'
                  : 'text-neutral-500'
              }`}
            >
              Whole Doc
            </button>
            <button
              type="button"
              onClick={() => setApplyScope('selection')}
              className={`px-2 py-0.5 rounded ${
                applyScope === 'selection'
                  ? 'bg-white dark:bg-[#232730] text-blue-600 font-medium shadow-xs'
                  : 'text-neutral-500'
              }`}
            >
              Section
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { cols: 1 as const, label: '1 Col', Icon: FileText },
              { cols: 2 as const, label: '2 Cols', Icon: Columns2 },
              { cols: 3 as const, label: '3 Cols', Icon: Columns3 },
              { cols: 4 as const, label: '4 Cols', Icon: Columns4 },
            ]
          ).map(({ cols, label, Icon }) => {
            const active = applyScope === 'document' && layout.columns === cols;
            return (
              <button
                key={cols}
                type="button"
                onClick={() => handleSetColumns(cols)}
                className={`py-2 px-1 rounded-lg border flex flex-col items-center gap-1 font-medium transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="text-[10px]">{label}</span>
              </button>
            );
          })}
        </div>
        {applyScope === 'selection' && (
          <p className="text-[10px] text-neutral-400">
            Wraps selected text or inserts an independent multi-column section with draggable column widths.
          </p>
        )}
      </div>

      {/* Column Gap & Break */}
      <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
        <div>
          <div className="flex justify-between text-[11px] text-neutral-500 mb-0.5">
            <span>Column Gap</span>
            <span className="tabular-nums">{layout.columnGap}px</span>
          </div>
          <input
            type="range"
            min={12}
            max={64}
            step={2}
            value={layout.columnGap}
            onChange={(e) =>
              onUpdateLayout({ ...layout, columnGap: Number(e.target.value) })
            }
            className="w-full accent-blue-600"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            editor.chain().focus().insertColumnBreak().run();
            onClose();
          }}
          className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center gap-1.5 font-medium"
        >
          <SplitSquareHorizontal className="w-3.5 h-3.5 text-blue-600" />
          Insert Manual Column Break
        </button>
      </div>

      {/* Page Width & Margins */}
      <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
        <div className="text-[11px] font-medium text-neutral-500">Page Width & Margins</div>
        <div className="grid grid-cols-4 gap-1">
          {(['narrow', 'centered', 'wide', 'full'] as PageWidthMode[]).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onUpdatePageWidth(w)}
              className={`py-1 rounded capitalize text-[11px] ${
                note.pageWidth === w
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 font-semibold border border-blue-400/50'
                  : 'border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {w}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between text-[10px] text-neutral-500">
              <span>Side Margin</span>
              <span className="tabular-nums">{note.spacing.pageMarginX}px</span>
            </div>
            <input
              type="range"
              min={16}
              max={96}
              step={4}
              value={note.spacing.pageMarginX}
              onChange={(e) =>
                onUpdateMargins(Number(e.target.value), note.spacing.pageMarginY)
              }
              className="w-full accent-blue-600"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-neutral-500">
              <span>Top/Bot Margin</span>
              <span className="tabular-nums">{note.spacing.pageMarginY}px</span>
            </div>
            <input
              type="range"
              min={16}
              max={96}
              step={4}
              value={note.spacing.pageMarginY}
              onChange={(e) =>
                onUpdateMargins(note.spacing.pageMarginX, Number(e.target.value))
              }
              className="w-full accent-blue-600"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
