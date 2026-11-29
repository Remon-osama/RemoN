import {
  ArrowDown,
  ArrowUp,
  Copy,
  GripHorizontal,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { FloatingTextBox } from '../types/remonote';
import { bilingualSpellchecker, type SpellLang } from '../utils/spellchecker';

interface FloatingTextLayerProps {
  boxes: FloatingTextBox[];
  selectedBoxId: string | null;
  readOnly?: boolean;
  zoom?: number;
  spellcheckEnabled?: boolean;
  spellcheckLanguages?: SpellLang[];
  fallbackLang?: SpellLang;
  onSpellErrorClick?: (info: {
    boxId: string;
    word: string;
    lang: SpellLang;
    start: number;
    end: number;
    rect: DOMRect;
  }) => void;
  onSelectBox: (id: string | null) => void;
  onUpdateBox: (id: string, patch: Partial<FloatingTextBox>) => void;
  onDeleteBox: (id: string) => void;
  onDuplicateBox: (box: FloatingTextBox) => void;
}

const BOX_BG_PRESETS = [
  { label: 'Transparent', value: 'transparent' },
  { label: 'Clean Paper', value: 'rgba(255,255,255,0.92)' },
  { label: 'Warm Note', value: 'rgba(254, 249, 195, 0.72)' },
  { label: 'Clinical Blue', value: 'rgba(219, 234, 254, 0.72)' },
  { label: 'Physio Green', value: 'rgba(220, 252, 231, 0.72)' },
  { label: 'Alert Red', value: 'rgba(254, 226, 226, 0.72)' },
  { label: 'Dark Slate', value: 'rgba(30, 33, 40, 0.9)' },
];

const BOX_FONT_SIZES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 24];

export const FloatingTextLayer: React.FC<FloatingTextLayerProps> = ({
  boxes,
  selectedBoxId,
  readOnly = false,
  zoom = 1,
  spellcheckEnabled = false,
  spellcheckLanguages = ['en', 'es'],
  fallbackLang = 'en',
  onSpellErrorClick,
  onSelectBox,
  onUpdateBox,
  onDeleteBox,
  onDuplicateBox,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  useEffect(() => {
    if (!selectedBoxId || (editingId && editingId !== selectedBoxId)) {
      setEditingId(null);
    }
  }, [selectedBoxId, editingId]);

  useEffect(() => {
    if (!selectedBoxId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingId(null);
        onSelectBox(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBoxId, onSelectBox]);

  const dragRef = useRef<{
    mode: 'move' | 'resize';
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const scale = zoomRef.current || 1;
      const dx = (e.clientX - d.startX) / scale;
      const dy = (e.clientY - d.startY) / scale;
      if (d.mode === 'move') {
        onUpdateBox(d.id, {
          x: Math.max(0, Math.round(d.origX + dx)),
          y: Math.max(0, Math.round(d.origY + dy)),
        });
      } else {
        onUpdateBox(d.id, {
          width: Math.max(110, Math.round(d.origW + dx)),
          height: Math.max(44, Math.round(d.origH + dy)),
        });
      }
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [onUpdateBox]);

  const sorted = [...boxes].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div className="pointer-events-none absolute inset-0 z-15 overflow-visible">
      {sorted.map((box) => {
        const selected = !readOnly && selectedBoxId === box.id;
        const isEditing = !readOnly && editingId === box.id;
        const borderClass =
          box.borderStyle === 'none'
            ? selected
              ? 'border border-dashed border-blue-400'
              : 'border border-transparent hover:border-neutral-300/60 dark:hover:border-neutral-700/60'
            : box.borderStyle === 'dashed'
              ? 'border border-dashed border-neutral-300 dark:border-neutral-600'
              : 'border border-neutral-200 dark:border-neutral-700';

        return (
          <div
            key={box.id}
            style={{
              left: box.x,
              top: box.y,
              width: box.width,
              minHeight: box.height,
              zIndex: box.zIndex + (selected ? 35 : 0),
              backgroundColor: box.bgColor === 'transparent' ? 'transparent' : box.bgColor,
            }}
            onClick={(e) => {
              if (readOnly) return;
              e.stopPropagation();
              onSelectBox(box.id);
            }}
            onDoubleClick={(e) => {
              if (readOnly) return;
              e.stopPropagation();
              onSelectBox(box.id);
              setEditingId(box.id);
            }}
            className={`pointer-events-auto absolute rounded-lg transition-shadow ${borderClass} ${
              selected ? 'ring-2 ring-blue-500 shadow-lg' : ''
            }`}
          >
            {/* Drag Handle & Controls */}
            {selected && (
              <div
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="no-print absolute -top-10 left-0 flex items-center gap-1 px-1.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-lg z-50 whitespace-nowrap text-xs"
              >
                <div
                  onPointerDown={(e) => {
                    if (box.locked) return;
                    e.preventDefault();
                    e.stopPropagation();
                    dragRef.current = {
                      mode: 'move',
                      id: box.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: box.x,
                      origY: box.y,
                      origW: box.width,
                      origH: box.height,
                    };
                  }}
                  title="Drag text box"
                  className={`px-1 py-0.5 rounded flex items-center gap-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                    box.locked ? 'cursor-default opacity-50' : 'cursor-move'
                  }`}
                >
                  <GripHorizontal className="w-3.5 h-3.5" />
                </div>

                <select
                  value={box.fontSize}
                  onChange={(e) => onUpdateBox(box.id, { fontSize: Number(e.target.value) })}
                  className="px-1 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 bg-transparent text-[11px] tabular-nums"
                  title="Text box font size"
                >
                  {BOX_FONT_SIZES.map((sz) => (
                    <option key={sz} value={sz} className="bg-white dark:bg-neutral-900">
                      {sz}px
                    </option>
                  ))}
                </select>

                <input
                  type="color"
                  title="Text color"
                  value={box.textColor === 'inherit' ? '#17191E' : box.textColor}
                  onChange={(e) => onUpdateBox(box.id, { textColor: e.target.value })}
                  className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                />

                <select
                  value={box.bgColor}
                  onChange={(e) => onUpdateBox(box.id, { bgColor: e.target.value })}
                  className="px-1 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 bg-transparent text-[11px] max-w-[88px]"
                  title="Background style"
                >
                  {BOX_BG_PRESETS.map((bg) => (
                    <option key={bg.value} value={bg.value} className="bg-white dark:bg-neutral-900">
                      {bg.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateBox(box.id, {
                      borderStyle:
                        box.borderStyle === 'none'
                          ? 'subtle'
                          : box.borderStyle === 'subtle'
                            ? 'dashed'
                            : 'none',
                    })
                  }
                  className="px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px]"
                  title="Cycle border style"
                >
                  Border
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateBox(box.id, { zIndex: box.zIndex + 1 })}
                  className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Bring Forward"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateBox(box.id, { zIndex: Math.max(1, box.zIndex - 1) })}
                  className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Send Backward"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateBox(box.id, { locked: !box.locked })}
                  className={`p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                    box.locked ? 'text-amber-500' : ''
                  }`}
                  title={box.locked ? 'Unlock' : 'Lock'}
                >
                  {box.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateBox(box)}
                  className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Duplicate"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBox(box.id)}
                  className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                  title="Delete"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Text Content Area */}
            <div className="p-2.5 h-full">
              {isEditing || selected ? (
                <textarea
                  autoFocus={isEditing}
                  spellCheck={!spellcheckEnabled}
                  value={box.text}
                  onChange={(e) => onUpdateBox(box.id, { text: e.target.value })}
                  onBlur={() => setEditingId(null)}
                  onPointerDown={(e) => e.stopPropagation()}
                  placeholder="Write anywhere..."
                  style={{
                    fontSize: `${box.fontSize}px`,
                    color:
                      box.textColor === 'inherit'
                        ? undefined
                        : box.textColor,
                    minHeight: `${Math.max(24, box.height - 20)}px`,
                  }}
                  className={`w-full h-full bg-transparent outline-none resize-none leading-snug ${
                    box.bgColor.includes('255,255,255') ||
                    box.bgColor.includes('254,') ||
                    box.bgColor.includes('219,') ||
                    box.bgColor.includes('220,')
                      ? 'text-neutral-900'
                      : box.bgColor.includes('30, 33, 40')
                        ? 'text-neutral-100'
                        : 'text-neutral-900 dark:text-neutral-100'
                  }`}
                />
              ) : (
                <div
                  onPointerDown={(e) => {
                    if (readOnly || box.locked) return;
                    e.stopPropagation();
                    onSelectBox(box.id);
                    dragRef.current = {
                      mode: 'move',
                      id: box.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: box.x,
                      origY: box.y,
                      origW: box.width,
                      origH: box.height,
                    };
                  }}
                  style={{
                    fontSize: `${box.fontSize}px`,
                    color: box.textColor === 'inherit' ? undefined : box.textColor,
                  }}
                  className={`whitespace-pre-wrap leading-snug ${
                    box.locked ? 'cursor-default' : 'cursor-move'
                  } ${
                    box.bgColor.includes('255,255,255') ||
                    box.bgColor.includes('254,') ||
                    box.bgColor.includes('219,') ||
                    box.bgColor.includes('220,')
                      ? 'text-neutral-900'
                      : box.bgColor.includes('30, 33, 40')
                        ? 'text-neutral-100'
                        : 'text-neutral-900 dark:text-neutral-100'
                  }`}
                >
                  {(() => {
                    if (!box.text) return 'Double-click to write...';
                    if (readOnly || !spellcheckEnabled || !bilingualSpellchecker.isReady()) {
                      return box.text;
                    }
                    const errors = bilingualSpellchecker.findErrorsInText(
                      box.text,
                      fallbackLang,
                      spellcheckLanguages
                    );
                    if (errors.length === 0) return box.text;
                    const parts: React.ReactNode[] = [];
                    let cursor = 0;
                    errors.forEach((err, idx) => {
                      if (err.start > cursor) {
                        parts.push(box.text.slice(cursor, err.start));
                      }
                      parts.push(
                        <span
                          key={`${box.id}-err-${idx}-${err.start}`}
                          className="rn-spell-error"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSpellErrorClick?.({
                              boxId: box.id,
                              word: err.word,
                              lang: err.contextLang,
                              start: err.start,
                              end: err.end,
                              rect: (e.currentTarget as HTMLElement).getBoundingClientRect(),
                            });
                          }}
                        >
                          {box.text.slice(err.start, err.end)}
                        </span>
                      );
                      cursor = err.end;
                    });
                    if (cursor < box.text.length) {
                      parts.push(box.text.slice(cursor));
                    }
                    return parts;
                  })()}
                </div>
              )}
            </div>

            {/* Bottom-Right Resize Handle */}
            {selected && !box.locked && (
              <div
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  dragRef.current = {
                    mode: 'resize',
                    id: box.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: box.x,
                    origY: box.y,
                    origW: box.width,
                    origH: box.height,
                  };
                }}
                title="Resize text box"
                className="no-print absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-blue-600 shadow cursor-nwse-resize z-40"
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
