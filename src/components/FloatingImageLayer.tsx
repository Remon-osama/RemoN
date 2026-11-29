import {
  ArrowDown,
  ArrowUp,
  Copy,
  Crop,
  Lock,
  Pencil,
  RotateCw,
  Sparkles,
  Trash2,
  Unlock,
  WrapText,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { FloatingImage } from '../types/remonote';

interface FloatingImageLayerProps {
  images: FloatingImage[];
  selectedImageId: string | null;
  readOnly?: boolean;
  zoom?: number;
  onSelectImage: (id: string | null) => void;
  onUpdateImage: (id: string, patch: Partial<FloatingImage>) => void;
  onDeleteImage: (id: string) => void;
  onDuplicateImage: (img: FloatingImage) => void;
  onOpenAnnotator: (img: FloatingImage) => void;
  onGenerateFlashcard?: (img: FloatingImage) => void;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const FloatingImageLayer: React.FC<FloatingImageLayerProps> = ({
  images,
  selectedImageId,
  readOnly = false,
  zoom = 1,
  onSelectImage,
  onUpdateImage,
  onDeleteImage,
  onDuplicateImage,
  onOpenAnnotator,
  onGenerateFlashcard,
}) => {
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  useEffect(() => {
    if (!selectedImageId || (editingMetaId && editingMetaId !== selectedImageId)) {
      setEditingMetaId(null);
    }
  }, [selectedImageId, editingMetaId]);

  useEffect(() => {
    if (!selectedImageId || readOnly) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingMetaId) setEditingMetaId(null);
        else onSelectImage(null);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.closest('[data-spell-popover]') ||
            target.closest('[role="dialog"]'))
        ) {
          return;
        }
        // If user is actively focused inside ProseMirror text editor or a floating text box, don't hijack typing Backspace
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          (active.tagName === 'INPUT' ||
            active.tagName === 'TEXTAREA' ||
            active.tagName === 'SELECT' ||
            active.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        setEditingMetaId(null);
        onDeleteImage(selectedImageId);
        onSelectImage(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [selectedImageId, editingMetaId, readOnly, onSelectImage, onDeleteImage]);

  const dragState = useRef<{
    mode: 'move' | 'resize' | 'rotate';
    id: string;
    handle?: ResizeHandle;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    centerX: number;
    centerY: number;
    aspect: number;
  } | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds) return;
      const scale = zoomRef.current || 1;
      const dx = (e.clientX - ds.startX) / scale;
      const dy = (e.clientY - ds.startY) / scale;

      if (ds.mode === 'move') {
        onUpdateImage(ds.id, {
          x: Math.max(0, Math.round(ds.origX + dx)),
          y: Math.max(0, Math.round(ds.origY + dy)),
        });
      } else if (ds.mode === 'resize' && ds.handle) {
        let nextX = ds.origX;
        let nextY = ds.origY;
        let nextW = ds.origW;
        let nextH = ds.origH;
        const minSize = 60;

        if (ds.handle.includes('e')) nextW = Math.max(minSize, ds.origW + dx);
        if (ds.handle.includes('s')) nextH = Math.max(minSize, ds.origH + dy);
        if (ds.handle.includes('w')) {
          const w = Math.max(minSize, ds.origW - dx);
          nextX = ds.origX + (ds.origW - w);
          nextW = w;
        }
        if (ds.handle.includes('n')) {
          const h = Math.max(minSize, ds.origH - dy);
          nextY = ds.origY + (ds.origH - h);
          nextH = h;
        }

        // Preserve aspect ratio on corner drag unless Shift is held
        const isCorner = ds.handle.length === 2;
        if (isCorner && !e.shiftKey) {
          nextH = Math.max(minSize, Math.round(nextW / ds.aspect));
          if (ds.handle.includes('n')) {
            nextY = ds.origY + (ds.origH - nextH);
          }
        }

        onUpdateImage(ds.id, {
          x: Math.max(0, Math.round(nextX)),
          y: Math.max(0, Math.round(nextY)),
          width: Math.round(nextW),
          height: Math.round(nextH),
        });
      } else if (ds.mode === 'rotate') {
        const angleRad = Math.atan2(e.clientY - ds.centerY, e.clientX - ds.centerX);
        let deg = Math.round((angleRad * 180) / Math.PI + 90);
        if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        onUpdateImage(ds.id, { rotation: deg });
      }
    };

    const onPointerUp = () => {
      dragState.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [onUpdateImage]);

  const sorted = [...images].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-visible">
      {sorted.map((img) => {
        const selected = !readOnly && selectedImageId === img.id;
        const borderClass =
          img.borderStyle === 'solid'
            ? 'border-2 border-neutral-400 dark:border-neutral-500'
            : img.borderStyle === 'dashed'
              ? 'border-2 border-dashed border-neutral-400 dark:border-neutral-500'
              : img.borderStyle === 'subtle'
                ? 'border border-neutral-200 dark:border-neutral-700'
                : 'border border-transparent';

        const shadowClass =
          img.shadowStyle === 'elevated'
            ? 'shadow-xl'
            : img.shadowStyle === 'soft'
              ? 'shadow-md'
              : '';

        const crop = img.cropRect;
        const clipPath = crop
          ? `inset(${crop.y}% ${Math.max(0, 100 - crop.x - crop.w)}% ${Math.max(0, 100 - crop.y - crop.h)}% ${crop.x}%)`
          : undefined;

        return (
          <div
            key={img.id}
            tabIndex={readOnly ? undefined : -1}
            style={{
              left: img.x,
              top: img.y,
              width: img.width,
              zIndex: img.zIndex + (selected ? 30 : 0),
              transform: `rotate(${img.rotation || 0}deg)`,
              opacity: img.opacity ?? 1,
            }}
            onClick={(e) => {
              if (readOnly) return;
              e.stopPropagation();
              onSelectImage(img.id);
              const active = document.activeElement as HTMLElement | null;
              if (active && active !== e.currentTarget && active.closest('.ProseMirror')) {
                active.blur();
              }
              e.currentTarget.focus({ preventScroll: true });
            }}
            className={`pointer-events-auto absolute group select-none outline-none ${
              selected ? 'ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-[#1B1E24] rounded-lg' : ''
            }`}
          >
            {/* Floating Action Toolbar when Selected */}
            {selected && (
              <div
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="no-print absolute -top-11 left-0 flex items-center gap-1 px-1.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-lg z-50 whitespace-nowrap"
              >
                <button
                  type="button"
                  onClick={() => onOpenAnnotator(img)}
                  className="px-2 py-1 rounded text-xs font-medium flex items-center gap-1 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Annotate & Crop image"
                >
                  <Pencil className="w-3.5 h-3.5" /> Annotate
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAnnotator(img)}
                  className="p-1 rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Crop image"
                >
                  <Crop className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateImage(img.id, { zIndex: img.zIndex + 1 })}
                  className="p-1 rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Bring Forward"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateImage(img.id, { zIndex: Math.max(1, img.zIndex - 1) })}
                  className="p-1 rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Send Backward"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateImage(img.id, { locked: !img.locked })}
                  className={`p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                    img.locked ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-600 dark:text-neutral-300'
                  }`}
                  title={img.locked ? 'Unlock position' : 'Lock position'}
                >
                  {img.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const cur = img.wrapMode ?? 'auto';
                    const next: NonNullable<FloatingImage['wrapMode']> =
                      cur === 'auto' ? 'top-bottom' : cur === 'top-bottom' ? 'none' : 'auto';
                    onUpdateImage(img.id, { wrapMode: next, wrapText: next !== 'none' });
                  }}
                  className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                    (img.wrapMode ?? 'auto') !== 'none'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                  title="Text Wrap Mode (Auto Wrap Around / Top & Bottom / Float Over)"
                >
                  <WrapText className="w-3.5 h-3.5" />
                  <span>
                    {(img.wrapMode ?? 'auto') === 'auto'
                      ? 'Wrap'
                      : img.wrapMode === 'top-bottom'
                        ? 'Top/Bot'
                        : 'Over'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMetaId(editingMetaId === img.id ? null : img.id)}
                  className="px-2 py-1 rounded text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Style, Opacity & OCR Text"
                >
                  Style
                </button>
                {onGenerateFlashcard && (
                  <button
                    type="button"
                    onClick={() => onGenerateFlashcard(img)}
                    className="px-2 py-1 rounded text-xs font-medium flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    title="Generate AI Flashcard from diagram (Alt+F)"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Flashcard AI
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDuplicateImage(img)}
                  className="p-1 rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Duplicate image"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteImage(img.id)}
                  className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                  title="Delete image (Delete / Backspace)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Style / Opacity / OCR Popover */}
            {selected && editingMetaId === img.id && (
              <div
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="no-print absolute left-0 top-full mt-2 w-72 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-xl p-3 z-50 text-xs space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-neutral-600 dark:text-neutral-300">Opacity</span>
                  <span className="tabular-nums text-neutral-500">{Math.round((img.opacity ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={Math.round((img.opacity ?? 1) * 100)}
                  onChange={(e) => onUpdateImage(img.id, { opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-blue-600"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Border</label>
                    <select
                      value={img.borderStyle}
                      onChange={(e) =>
                        onUpdateImage(img.id, { borderStyle: e.target.value as FloatingImage['borderStyle'] })
                      }
                      className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                    >
                      <option value="none">None</option>
                      <option value="subtle">Subtle</option>
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Shadow</label>
                    <select
                      value={img.shadowStyle}
                      onChange={(e) =>
                        onUpdateImage(img.id, { shadowStyle: e.target.value as FloatingImage['shadowStyle'] })
                      }
                      className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                    >
                      <option value="none">None</option>
                      <option value="soft">Soft</option>
                      <option value="elevated">Elevated</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Text Wrapping</label>
                  <select
                    value={img.wrapMode ?? 'auto'}
                    onChange={(e) => {
                      const next = e.target.value as NonNullable<FloatingImage['wrapMode']>;
                      onUpdateImage(img.id, { wrapMode: next, wrapText: next !== 'none' });
                    }}
                    className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                  >
                    <option value="auto">Auto Wrap Around Photo</option>
                    <option value="top-bottom">Top &amp; Bottom Only</option>
                    <option value="none">Float Over Text</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Caption</label>
                  <input
                    type="text"
                    value={img.caption}
                    onChange={(e) => onUpdateImage(img.id, { caption: e.target.value })}
                    placeholder="Figure caption..."
                    className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    Searchable Image / OCR Text
                  </label>
                  <textarea
                    rows={2}
                    value={img.ocrText}
                    onChange={(e) => onUpdateImage(img.id, { ocrText: e.target.value })}
                    placeholder="Keywords or text inside diagram for global search..."
                    className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 resize-none"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-neutral-500">Rotation: {img.rotation || 0}°</span>
                  <button
                    type="button"
                    onClick={() => onUpdateImage(img.id, { rotation: 0 })}
                    className="text-[11px] text-blue-600 hover:underline"
                  >
                    Reset Angle
                  </button>
                </div>
              </div>
            )}

            {/* Image + SVG Annotation Layer */}
            <div
              onPointerDown={(e) => {
                if (readOnly) return;
                e.stopPropagation();
                onSelectImage(img.id);
                const active = document.activeElement as HTMLElement | null;
                if (active && active.closest('.ProseMirror')) {
                  active.blur();
                }
                (e.currentTarget.parentElement as HTMLElement | null)?.focus({ preventScroll: true });
                if (img.locked) return;
                e.preventDefault();
                dragState.current = {
                  mode: 'move',
                  id: img.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: img.x,
                  origY: img.y,
                  origW: img.width,
                  origH: img.height,
                  origRot: img.rotation || 0,
                  centerX: 0,
                  centerY: 0,
                  aspect: img.width / Math.max(1, img.height),
                };
              }}
              style={{ width: img.width, height: img.height }}
              className={`relative overflow-hidden rounded-lg bg-white dark:bg-neutral-900 ${borderClass} ${shadowClass} ${
                readOnly || img.locked ? 'cursor-default' : 'cursor-move'
              }`}
            >
              <img
                src={img.src}
                alt={img.caption || 'Medical diagram'}
                referrerPolicy="no-referrer"
                draggable={false}
                style={clipPath ? { clipPath } : undefined}
                className="w-full h-full object-contain pointer-events-none select-none"
              />

              {/* Rendered vector annotations */}
              {img.annotations && img.annotations.length > 0 && (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <defs>
                    <marker
                      id={`arrow-${img.id}`}
                      markerWidth="6"
                      markerHeight="6"
                      refX="5"
                      refY="3"
                      orient="auto"
                    >
                      <path d="M0,0 L6,3 L0,6 Z" fill="currentColor" />
                    </marker>
                  </defs>
                  {img.annotations.map((ann) => {
                    if (ann.type === 'arrow' && ann.x1 !== undefined && ann.y1 !== undefined && ann.x2 !== undefined && ann.y2 !== undefined) {
                      return (
                        <line
                          key={ann.id}
                          x1={ann.x1}
                          y1={ann.y1}
                          x2={ann.x2}
                          y2={ann.y2}
                          stroke={ann.color}
                          strokeWidth={ann.strokeWidth * 0.45}
                          markerEnd={`url(#arrow-${img.id})`}
                          style={{ color: ann.color }}
                        />
                      );
                    }
                    if (ann.type === 'circle' && ann.x1 !== undefined && ann.y1 !== undefined && ann.x2 !== undefined && ann.y2 !== undefined) {
                      const cx = (ann.x1 + ann.x2) / 2;
                      const cy = (ann.y1 + ann.y2) / 2;
                      const rx = Math.abs(ann.x2 - ann.x1) / 2;
                      const ry = Math.abs(ann.y2 - ann.y1) / 2;
                      return (
                        <ellipse
                          key={ann.id}
                          cx={cx}
                          cy={cy}
                          rx={rx}
                          ry={ry}
                          fill="none"
                          stroke={ann.color}
                          strokeWidth={ann.strokeWidth * 0.45}
                        />
                      );
                    }
                    if (ann.type === 'rect' && ann.x1 !== undefined && ann.y1 !== undefined && ann.x2 !== undefined && ann.y2 !== undefined) {
                      return (
                        <rect
                          key={ann.id}
                          x={Math.min(ann.x1, ann.x2)}
                          y={Math.min(ann.y1, ann.y2)}
                          width={Math.abs(ann.x2 - ann.x1)}
                          height={Math.abs(ann.y2 - ann.y1)}
                          fill="none"
                          stroke={ann.color}
                          strokeWidth={ann.strokeWidth * 0.45}
                        />
                      );
                    }
                    if (ann.type === 'freehand' && ann.points && ann.points.length > 1) {
                      const d = ann.points
                        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                        .join(' ');
                      return (
                        <path
                          key={ann.id}
                          d={d}
                          fill="none"
                          stroke={ann.color}
                          strokeWidth={ann.strokeWidth * 0.45}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      );
                    }
                    if (ann.type === 'text' && ann.x1 !== undefined && ann.y1 !== undefined && ann.text) {
                      return (
                        <text
                          key={ann.id}
                          x={ann.x1}
                          y={ann.y1}
                          fill={ann.color}
                          fontSize="4.5"
                          fontWeight="700"
                        >
                          {ann.text}
                        </text>
                      );
                    }
                    return null;
                  })}
                </svg>
              )}
            </div>

            {/* Caption */}
            {img.caption && (
              <div className="mt-1 px-1 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400 text-center">
                {img.caption}
              </div>
            )}

            {/* 8 Resize Handles + Rotate Handle */}
            {selected && !img.locked && (
              <>
                {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as ResizeHandle[]).map((handle) => {
                  const posClasses: Record<ResizeHandle, string> = {
                    nw: '-top-1.5 -left-1.5 cursor-nwse-resize',
                    n: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                    ne: '-top-1.5 -right-1.5 cursor-nesw-resize',
                    e: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize',
                    se: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
                    s: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                    sw: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
                    w: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize',
                  };
                  return (
                    <div
                      key={handle}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        dragState.current = {
                          mode: 'resize',
                          id: img.id,
                          handle,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: img.x,
                          origY: img.y,
                          origW: img.width,
                          origH: img.height,
                          origRot: img.rotation || 0,
                          centerX: 0,
                          centerY: 0,
                          aspect: img.width / Math.max(1, img.height),
                        };
                      }}
                      className={`no-print absolute w-3 h-3 rounded-full bg-white border-2 border-blue-600 shadow z-40 ${posClasses[handle]}`}
                    />
                  );
                })}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const parent = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
                    dragState.current = {
                      mode: 'rotate',
                      id: img.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: img.x,
                      origY: img.y,
                      origW: img.width,
                      origH: img.height,
                      origRot: img.rotation || 0,
                      centerX: parent.left + parent.width / 2,
                      centerY: parent.top + parent.height / 2,
                      aspect: 1,
                    };
                  }}
                  title="Drag to rotate"
                  className="no-print absolute -bottom-8 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white dark:bg-[#1E2128] border border-neutral-300 dark:border-neutral-600 shadow flex items-center justify-center text-neutral-600 dark:text-neutral-300 cursor-grab"
                >
                  <RotateCw className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};
