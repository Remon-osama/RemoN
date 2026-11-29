import type { Editor } from '@tiptap/react';
import { CellSelection, TableMap, cellAround } from '@tiptap/pm/tables';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Columns,
  Copy,
  Eraser,
  Merge,
  Minus,
  PaintBucket,
  Plus,
  Rows,
  Split,
  Table2,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useAppStore } from '../store/useAppStore';

type ColorScope = 'cell' | 'row' | 'column' | 'table';

interface TableControlsPopoverProps {
  editor: Editor;
  initialTab?: 'insert' | 'edit';
  onClose: () => void;
}

const CLINICAL_PASTELS = [
  { label: 'Header Blue', color: '#DBEAFE' },
  { label: 'Normal Green', color: '#DCFCE7' },
  { label: 'Abnormal Red', color: '#FEE2E2' },
  { label: 'Clinical Yellow', color: '#FEF9C3' },
  { label: 'Pharm Purple', color: '#F3E8FF' },
  { label: 'Alert Orange', color: '#FFEDD5' },
  { label: 'Neutral Slate', color: '#F1F5F9' },
  { label: 'Teal Tint', color: '#CCFBF1' },
];

const PRESET_SWATCHES = [
  '#EFF6FF',
  '#BFDBFE',
  '#ECFDF5',
  '#A7F3D0',
  '#FEF2F2',
  '#FECACA',
  '#FFFBEB',
  '#FDE68A',
  '#F5F3FF',
  '#DDD6FE',
  '#E2E8F0',
  '#1E293B',
];

const TEXT_COLORS = [
  { label: 'Default', color: '' },
  { label: 'Dark Slate', color: '#0F172A' },
  { label: 'Blue', color: '#1D4ED8' },
  { label: 'Green', color: '#15803D' },
  { label: 'Red', color: '#B91C1C' },
  { label: 'Purple', color: '#7E22CE' },
  { label: 'White', color: '#FFFFFF' },
];

const BORDER_COLORS = [
  { label: 'Default', color: '' },
  { label: 'Light Gray', color: '#CBD5E1' },
  { label: 'Charcoal', color: '#475569' },
  { label: 'Blue', color: '#3B82F6' },
  { label: 'Green', color: '#16A34A' },
  { label: 'Red', color: '#DC2626' },
];

const GRID_MAX_COLS = 10;
const GRID_MAX_ROWS = 8;

function getTableContext(editor: Editor) {
  const { state } = editor;
  const $anchor = cellAround(state.selection.$anchor);
  if (!$anchor) return null;

  let tableDepth = -1;
  for (let d = $anchor.depth; d >= 0; d--) {
    if ($anchor.node(d).type.name === 'table') {
      tableDepth = d;
      break;
    }
  }
  if (tableDepth < 0) return null;

  const tableNode = $anchor.node(tableDepth);
  const tableStart = $anchor.start(tableDepth);
  const map = TableMap.get(tableNode);
  const anchorCellRel = $anchor.pos - tableStart;

  const cellPositions = new Set<number>();
  if (state.selection instanceof CellSelection) {
    state.selection.forEachCell((_cell, pos) => {
      cellPositions.add(pos - tableStart);
    });
  } else {
    cellPositions.add(anchorCellRel);
  }

  return { tableNode, tableStart, map, anchorCellRel, cellPositions };
}

function collectScopeCellPositions(editor: Editor, scope: ColorScope): number[] {
  const ctx = getTableContext(editor);
  if (!ctx) return [];
  const { map, tableStart, cellPositions } = ctx;

  if (scope === 'cell') {
    return Array.from(cellPositions).map((rel) => tableStart + rel);
  }

  if (scope === 'table') {
    const unique = new Set<number>();
    for (const rel of map.map) unique.add(tableStart + rel);
    return Array.from(unique);
  }

  const targetRows = new Set<number>();
  const targetCols = new Set<number>();
  for (const rel of cellPositions) {
    const rect = map.findCell(rel);
    for (let r = rect.top; r < rect.bottom; r++) targetRows.add(r);
    for (let c = rect.left; c < rect.right; c++) targetCols.add(c);
  }

  const result = new Set<number>();
  for (let r = 0; r < map.height; r++) {
    for (let c = 0; c < map.width; c++) {
      if (
        (scope === 'row' && targetRows.has(r)) ||
        (scope === 'column' && targetCols.has(c))
      ) {
        result.add(tableStart + map.map[r * map.width + c]);
      }
    }
  }
  return Array.from(result);
}

export const TableControlsPopover: React.FC<TableControlsPopoverProps> = ({
  editor,
  initialTab,
  onClose,
}) => {
  const { settings, updateSettings } = useAppStore();
  const inTable = editor.isActive('table');

  const [tab, setTab] = useState<'insert' | 'edit'>(
    initialTab ?? (inTable ? 'edit' : 'insert')
  );
  const [hoverSize, setHoverSize] = useState<{ cols: number; rows: number }>({
    cols: 3,
    rows: 3,
  });
  const [customCols, setCustomCols] = useState(4);
  const [customRows, setCustomRows] = useState(4);
  const [withHeader, setWithHeader] = useState(true);

  const [colorScope, setColorScope] = useState<ColorScope>('cell');
  const [customHex, setCustomHex] = useState('#DBEAFE');
  const [copiedCells, setCopiedCells] = useState<Array<{ text: string; attrs: Record<string, any> }> | null>(null);

  const recentColors = useMemo(
    () => (settings.recentTableColors || []).slice(0, 8),
    [settings.recentTableColors]
  );

  const currentCellAttrs = useMemo(() => {
    if (!inTable) return {};
    return editor.isActive('tableHeader')
      ? editor.getAttributes('tableHeader')
      : editor.getAttributes('tableCell');
  }, [editor, inTable, editor.state.selection]);

  const currentRowAttrs = useMemo(() => {
    if (!inTable) return {};
    return editor.getAttributes('tableRow');
  }, [editor, inTable, editor.state.selection]);

  const recordRecentColor = (hex: string) => {
    if (!hex) return;
    const norm = hex.toUpperCase();
    const next = [norm, ...recentColors.filter((c) => c.toUpperCase() !== norm)].slice(0, 8);
    updateSettings({ recentTableColors: next });
  };

  const applyCellAttrsByScope = (
    patch: Record<string, any>,
    scope: ColorScope = colorScope
  ) => {
    const absPositions = collectScopeCellPositions(editor, scope);
    if (absPositions.length === 0) return;

    const { state, view } = editor;
    const tr = state.tr;
    for (const pos of absPositions) {
      const cellNode = tr.doc.nodeAt(pos);
      if (!cellNode) continue;
      tr.setNodeMarkup(pos, undefined, {
        ...cellNode.attrs,
        ...patch,
      });
    }
    view.dispatch(tr);
    view.focus();
  };

  const applyRowHeight = (height: number | null) => {
    const { state, view } = editor;
    const $anchor = state.selection.$anchor;
    for (let d = $anchor.depth; d >= 0; d--) {
      if ($anchor.node(d).type.name === 'tableRow') {
        const rowPos = $anchor.before(d);
        const rowNode = $anchor.node(d);
        const tr = state.tr.setNodeMarkup(rowPos, undefined, {
          ...rowNode.attrs,
          height,
        });
        view.dispatch(tr);
        view.focus();
        return;
      }
    }
  };

  const insertTableDimensions = (rows: number, cols: number) => {
    const safeRows = Math.max(1, Math.min(50, Math.round(rows)));
    const safeCols = Math.max(1, Math.min(20, Math.round(cols)));
    editor
      .chain()
      .focus()
      .insertTable({ rows: safeRows, cols: safeCols, withHeaderRow: withHeader })
      .run();
    onClose();
  };

  const copySelectedCells = () => {
    const absPositions = collectScopeCellPositions(editor, 'cell');
    if (absPositions.length === 0) return;
    const collected: Array<{ text: string; attrs: Record<string, any> }> = [];
    for (const pos of absPositions) {
      const n = editor.state.doc.nodeAt(pos);
      if (n) {
        collected.push({
          text: n.textContent,
          attrs: { ...n.attrs },
        });
      }
    }
    setCopiedCells(collected);
  };

  const pasteIntoSelectedCells = () => {
    if (!copiedCells || copiedCells.length === 0) return;
    const absPositions = collectScopeCellPositions(editor, 'cell');
    if (absPositions.length === 0) return;

    const { state, view } = editor;
    let tr = state.tr;
    // Apply from end to start so text replacement offsets don't shift earlier cells
    const pairs = absPositions.map((pos, idx) => ({
      pos,
      src: copiedCells[idx % copiedCells.length],
    }));
    pairs.sort((a, b) => b.pos - a.pos);

    for (const { pos, src } of pairs) {
      const cellNode = tr.doc.nodeAt(pos);
      if (!cellNode) continue;
      tr = tr.setNodeMarkup(pos, undefined, {
        ...cellNode.attrs,
        backgroundColor: src.attrs.backgroundColor ?? null,
        textColor: src.attrs.textColor ?? null,
        verticalAlign: src.attrs.verticalAlign ?? null,
        cellPadding: src.attrs.cellPadding ?? null,
        borderColor: src.attrs.borderColor ?? null,
        borderWidth: src.attrs.borderWidth ?? null,
        borderStyle: src.attrs.borderStyle ?? null,
      });
      const contentStart = pos + 1;
      const contentEnd = pos + cellNode.nodeSize - 1;
      const pNode = state.schema.nodes.paragraph.create(
        null,
        src.text ? state.schema.text(src.text) : undefined
      );
      tr = tr.replaceWith(contentStart, contentEnd, pNode);
    }
    view.dispatch(tr);
    view.focus();
  };

  const activeBg = (currentCellAttrs.backgroundColor as string) || '';
  const activePadding = (currentCellAttrs.cellPadding as number) ?? 8;
  const activeBorderWidth = (currentCellAttrs.borderWidth as number) ?? 1;
  const activeBorderStyle = (currentCellAttrs.borderStyle as string) || 'solid';
  const activeVerticalAlign = (currentCellAttrs.verticalAlign as string) || 'top';
  const activeRowHeight = (currentRowAttrs.height as number) || 36;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="w-[336px] max-h-[82vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-3 z-50 text-xs space-y-3"
    >
      {/* Mode Switcher Tabs when inside a table */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800">
        <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-neutral-100">
          <Table2 className="w-3.5 h-3.5 text-blue-600" />
          <span>{tab === 'insert' ? 'Insert Table' : 'Table & Cell Formatting'}</span>
        </div>
        {inTable && (
          <div className="flex items-center rounded-lg bg-neutral-100 dark:bg-neutral-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setTab('edit')}
              className={`px-2 py-0.5 rounded-md font-medium ${
                tab === 'edit'
                  ? 'bg-white dark:bg-[#232730] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-500'
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setTab('insert')}
              className={`px-2 py-0.5 rounded-md font-medium ${
                tab === 'insert'
                  ? 'bg-white dark:bg-[#232730] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-500'
              }`}
            >
              + New
            </button>
          </div>
        )}
      </div>

      {tab === 'insert' || !inTable ? (
        <div className="space-y-3">
          {/* Interactive Hover Grid (Word-style) */}
          <div>
            <div className="flex items-center justify-between mb-1.5 text-[11px] text-neutral-500">
              <span>Select grid dimensions</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                {hoverSize.cols} cols × {hoverSize.rows} rows
              </span>
            </div>
            <div
              onMouseLeave={() => setHoverSize({ cols: 3, rows: 3 })}
              className="grid gap-1 p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900/60"
              style={{ gridTemplateColumns: `repeat(${GRID_MAX_COLS}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: GRID_MAX_ROWS }).map((_, rIdx) =>
                Array.from({ length: GRID_MAX_COLS }).map((__, cIdx) => {
                  const r = rIdx + 1;
                  const c = cIdx + 1;
                  const highlighted = r <= hoverSize.rows && c <= hoverSize.cols;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onMouseEnter={() => setHoverSize({ cols: c, rows: r })}
                      onClick={() => insertTableDimensions(r, c)}
                      className={`h-5 rounded-xs border transition-colors ${
                        highlighted
                          ? 'bg-blue-500/85 border-blue-600'
                          : 'bg-white dark:bg-[#1B1E24] border-neutral-300 dark:border-neutral-700 hover:border-blue-400'
                      }`}
                      title={`Insert ${c} columns × ${r} rows`}
                    />
                  );
                })
              )}
            </div>
          </div>

          {/* Custom Columns / Rows Numeric Input */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
            <div className="text-[11px] font-medium text-neutral-500">Custom Table Size</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900">
                <span className="text-neutral-500">Cols</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={customCols}
                  onChange={(e) => setCustomCols(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-12 text-right bg-transparent outline-none font-semibold tabular-nums"
                />
              </label>
              <label className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900">
                <span className="text-neutral-500">Rows</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={customRows}
                  onChange={(e) => setCustomRows(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="w-12 text-right bg-transparent outline-none font-semibold tabular-nums"
                />
              </label>
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={withHeader}
                  onChange={(e) => setWithHeader(e.target.checked)}
                  className="accent-blue-600"
                />
                Include header row
              </label>
              <button
                type="button"
                onClick={() => insertTableDimensions(customRows, customCols)}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
              >
                Insert {customCols}×{customRows}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Structure Actions */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-neutral-400">Rows, Columns & Cells</div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => editor.chain().focus().addRowBefore().run()}
                className="px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5"
              >
                <Plus className="w-3 h-3 text-blue-600" /> Row Above
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().addRowAfter().run()}
                className="px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5"
              >
                <Plus className="w-3 h-3 text-blue-600" /> Row Below
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().addColumnBefore().run()}
                className="px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5"
              >
                <Plus className="w-3 h-3 text-emerald-600" /> Col Left
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().addColumnAfter().run()}
                className="px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5"
              >
                <Plus className="w-3 h-3 text-emerald-600" /> Col Right
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().deleteRow().run()}
                className="px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 flex items-center gap-1.5"
              >
                <Minus className="w-3 h-3" /> Delete Row
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().deleteColumn().run()}
                className="px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 flex items-center gap-1.5"
              >
                <Minus className="w-3 h-3" /> Delete Col
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().mergeCells().run()}
                disabled={!editor.can().mergeCells()}
                className="px-2 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 flex items-center gap-1.5"
              >
                <Merge className="w-3 h-3" /> Merge Cells
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().splitCell().run()}
                disabled={!editor.can().splitCell()}
                className="px-2 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 flex items-center gap-1.5"
              >
                <Split className="w-3 h-3" /> Split Cell
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().toggleHeaderRow().run()}
                className="px-2 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5"
              >
                <Rows className="w-3 h-3" /> Toggle Header
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={copySelectedCells}
                  className="flex-1 px-1.5 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center gap-1"
                  title="Copy selected cell(s)"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
                <button
                  type="button"
                  onClick={pasteIntoSelectedCells}
                  disabled={!copiedCells}
                  className="flex-1 px-1.5 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 text-center"
                  title="Paste copied cell content & style"
                >
                  Paste
                </button>
              </div>
            </div>
          </div>

          {/* Background Color + Scope Selector */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-neutral-400 flex items-center gap-1">
                <PaintBucket className="w-3 h-3" /> Background Fill Scope
              </span>
              <button
                type="button"
                onClick={() => applyCellAttrsByScope({ backgroundColor: null })}
                className="text-[11px] text-neutral-500 hover:text-red-600 flex items-center gap-0.5"
              >
                <Eraser className="w-3 h-3" /> No Fill
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 bg-neutral-100 dark:bg-neutral-900 p-0.5 rounded-lg text-[10px]">
              {(
                [
                  { id: 'cell', label: 'Cell(s)' },
                  { id: 'row', label: 'Row' },
                  { id: 'column', label: 'Column' },
                  { id: 'table', label: 'Table' },
                ] as Array<{ id: ColorScope; label: string }>
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setColorScope(s.id)}
                  className={`py-1 rounded-md font-medium ${
                    colorScope === s.id
                      ? 'bg-white dark:bg-[#232730] text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div>
              <div className="text-[10px] text-neutral-400 mb-1">Soft Clinical Pastels</div>
              <div className="grid grid-cols-8 gap-1.5">
                {CLINICAL_PASTELS.map((c) => (
                  <button
                    key={c.color}
                    type="button"
                    title={c.label}
                    onClick={() => {
                      applyCellAttrsByScope({ backgroundColor: c.color });
                      recordRecentColor(c.color);
                      setCustomHex(c.color);
                    }}
                    style={{ backgroundColor: c.color }}
                    className={`w-6 h-6 rounded-md border transition-transform hover:scale-110 ${
                      activeBg.toLowerCase() === c.color.toLowerCase()
                        ? 'border-blue-600 ring-2 ring-blue-400/50'
                        : 'border-neutral-300 dark:border-neutral-600'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] text-neutral-400 mb-1">Preset Colors</div>
              <div className="grid grid-cols-12 gap-1">
                {PRESET_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    title={hex}
                    onClick={() => {
                      applyCellAttrsByScope({ backgroundColor: hex });
                      recordRecentColor(hex);
                      setCustomHex(hex);
                    }}
                    style={{ backgroundColor: hex }}
                    className="w-5 h-5 rounded border border-neutral-300 dark:border-neutral-600 hover:scale-110 transition-transform"
                  />
                ))}
              </div>
            </div>

            {/* Custom HEX + Color Input */}
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={/^#[0-9A-Fa-f]{6}$/.test(customHex) ? customHex : '#DBEAFE'}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setCustomHex(val);
                  applyCellAttrsByScope({ backgroundColor: val });
                  recordRecentColor(val);
                }}
                className="w-7 h-7 rounded border border-neutral-300 dark:border-neutral-600 cursor-pointer bg-transparent shrink-0"
                title="Pick custom cell fill color"
              />
              <input
                type="text"
                value={customHex}
                onChange={(e) => setCustomHex(e.target.value)}
                placeholder="#DBEAFE"
                className="flex-1 px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-mono text-[11px] uppercase outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (/^#[0-9A-Fa-f]{3,8}$/.test(customHex.trim())) {
                    const val = customHex.trim().toUpperCase();
                    applyCellAttrsByScope({ backgroundColor: val });
                    recordRecentColor(val);
                  }
                }}
                className="px-2 py-1 rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 font-medium"
              >
                Apply
              </button>
            </div>

            {recentColors.length > 0 && (
              <div>
                <div className="text-[10px] text-neutral-400 mb-1">Recently Used</div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {recentColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      onClick={() => applyCellAttrsByScope({ backgroundColor: hex })}
                      style={{ backgroundColor: hex }}
                      className="w-5 h-5 rounded border border-neutral-300 dark:border-neutral-600 hover:scale-110 transition-transform"
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Independent Text Color inside Cells */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-1.5">
            <div className="text-[11px] font-semibold text-neutral-400">
              Cell Text Color ({colorScope})
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {TEXT_COLORS.map((tc) => (
                <button
                  key={tc.label}
                  type="button"
                  title={tc.label}
                  onClick={() => applyCellAttrsByScope({ textColor: tc.color || null })}
                  className="w-6 h-6 rounded-full border border-neutral-300 dark:border-neutral-600 flex items-center justify-center font-bold text-[11px] bg-white dark:bg-neutral-900"
                  style={{ color: tc.color || undefined }}
                >
                  {tc.color === '' ? 'A' : 'A'}
                </button>
              ))}
              <input
                type="color"
                onChange={(e) => applyCellAttrsByScope({ textColor: e.target.value })}
                className="w-6 h-6 rounded-full border border-neutral-300 dark:border-neutral-600 cursor-pointer bg-transparent"
                title="Custom cell text color"
              />
            </div>
          </div>

          {/* Cell Alignment, Padding & Row Height */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-neutral-400">Alignment</span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => editor.chain().focus().setTextAlign('left').run()}
                  className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Align Left"
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().setTextAlign('center').run()}
                  className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Align Center"
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().setTextAlign('right').run()}
                  className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Align Right"
                >
                  <AlignRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().setTextAlign('justify').run()}
                  className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Justify"
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                </button>
                <div className="w-px h-3.5 bg-neutral-200 dark:bg-neutral-700 mx-0.5" />
                <button
                  type="button"
                  onClick={() => applyCellAttrsByScope({ verticalAlign: 'top' })}
                  className={`p-1 rounded ${activeVerticalAlign === 'top' ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
                  title="Vertical Top"
                >
                  <ArrowUpToLine className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyCellAttrsByScope({ verticalAlign: 'middle' })}
                  className={`p-1 rounded ${activeVerticalAlign === 'middle' ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
                  title="Vertical Middle"
                >
                  <Columns className="w-3.5 h-3.5 rotate-90" />
                </button>
                <button
                  type="button"
                  onClick={() => applyCellAttrsByScope({ verticalAlign: 'bottom' })}
                  className={`p-1 rounded ${activeVerticalAlign === 'bottom' ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-600' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}
                  title="Vertical Bottom"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex justify-between text-[10px] text-neutral-500 mb-0.5">
                  <span>Cell Padding</span>
                  <span className="tabular-nums">{activePadding}px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={22}
                  value={activePadding}
                  onChange={(e) =>
                    applyCellAttrsByScope({ cellPadding: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-neutral-500 mb-0.5">
                  <span>Row Height</span>
                  <span className="tabular-nums">
                    {currentRowAttrs.height ? `${activeRowHeight}px` : 'Auto'}
                  </span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={220}
                  value={activeRowHeight}
                  onChange={(e) => applyRowHeight(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
            </div>
          </div>

          {/* Borders */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-1.5">
            <div className="text-[11px] font-semibold text-neutral-400">
              Borders ({colorScope})
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={activeBorderStyle}
                onChange={(e) => applyCellAttrsByScope({ borderStyle: e.target.value })}
                className="flex-1 px-1.5 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-[11px]"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="none">No Border</option>
              </select>
              <select
                value={activeBorderWidth}
                onChange={(e) => applyCellAttrsByScope({ borderWidth: Number(e.target.value) })}
                className="w-16 px-1.5 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-[11px] tabular-nums"
              >
                <option value={1}>1px</option>
                <option value={2}>2px</option>
                <option value={3}>3px</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5 pt-0.5">
              {BORDER_COLORS.map((bc) => (
                <button
                  key={bc.label}
                  type="button"
                  title={`Border: ${bc.label}`}
                  onClick={() => applyCellAttrsByScope({ borderColor: bc.color || null })}
                  style={{ backgroundColor: bc.color || '#E3E6EC' }}
                  className="w-5 h-5 rounded border border-neutral-300 dark:border-neutral-600"
                />
              ))}
              <input
                type="color"
                onChange={(e) => applyCellAttrsByScope({ borderColor: e.target.value })}
                className="w-5 h-5 rounded border border-neutral-300 dark:border-neutral-600 cursor-pointer bg-transparent"
                title="Custom border color"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              editor.chain().focus().deleteTable().run();
              onClose();
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center gap-1.5 font-medium border border-red-200/70 dark:border-red-900/50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Entire Table
          </button>
        </div>
      )}
    </div>
  );
};
