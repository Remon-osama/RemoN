import {
  ArrowUpRight,
  Circle,
  Crop,
  Pencil,
  RotateCcw,
  Square,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import type { CropRect, FloatingImage, ImageAnnotation } from '../types/remonote';

interface ImageAnnotatorModalProps {
  image: FloatingImage;
  onSave: (patch: Partial<FloatingImage>) => void;
  onClose: () => void;
}

type Tool = 'arrow' | 'circle' | 'rect' | 'freehand' | 'text' | 'crop';

const COLORS = ['#DC2626', '#2563EB', '#16A34A', '#EA580C', '#9333EA', '#111827', '#FFFFFF'];

export const ImageAnnotatorModal: React.FC<ImageAnnotatorModalProps> = ({
  image,
  onSave,
  onClose,
}) => {
  const [tool, setTool] = useState<Tool>('arrow');
  const [color, setColor] = useState('#DC2626');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [annotations, setAnnotations] = useState<ImageAnnotation[]>(image.annotations || []);
  const [cropRect, setCropRect] = useState<CropRect | undefined>(image.cropRect);
  const [draft, setDraft] = useState<ImageAnnotation | null>(null);
  const [draftCrop, setDraftCrop] = useState<CropRect | null>(null);
  const [textInput, setTextInput] = useState<{ x: number; y: number; value: string } | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);

  const getRelPct = (e: React.PointerEvent) => {
    const rect = stageRef.current!.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const { x, y } = getRelPct(e);
    if (tool === 'text') {
      setTextInput({ x, y, value: '' });
      return;
    }
    if (tool === 'crop') {
      setDraftCrop({ x, y, w: 0, h: 0 });
      return;
    }
    const id = `ann-${Date.now()}`;
    if (tool === 'freehand') {
      setDraft({ id, type: 'freehand', color, strokeWidth, points: [{ x, y }] });
    } else {
      setDraft({ id, type: tool, color, strokeWidth, x1: x, y1: y, x2: x, y2: y });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const { x, y } = getRelPct(e);
    if (tool === 'crop' && draftCrop) {
      setDraftCrop({
        x: Math.min(draftCrop.x, x),
        y: Math.min(draftCrop.y, y),
        w: Math.abs(x - draftCrop.x),
        h: Math.abs(y - draftCrop.y),
      });
      return;
    }
    if (!draft) return;
    if (draft.type === 'freehand') {
      setDraft({ ...draft, points: [...(draft.points || []), { x, y }] });
    } else {
      setDraft({ ...draft, x2: x, y2: y });
    }
  };

  const handlePointerUp = () => {
    if (tool === 'crop' && draftCrop) {
      if (draftCrop.w > 5 && draftCrop.h > 5) {
        setCropRect(draftCrop);
      }
      setDraftCrop(null);
      return;
    }
    if (draft) {
      setAnnotations((prev) => [...prev, draft]);
      setDraft(null);
    }
  };

  const commitText = () => {
    if (textInput && textInput.value.trim()) {
      setAnnotations((prev) => [
        ...prev,
        {
          id: `ann-${Date.now()}`,
          type: 'text',
          color,
          strokeWidth,
          x1: textInput.x,
          y1: textInput.y,
          text: textInput.value.trim(),
        },
      ]);
    }
    setTextInput(null);
  };

  const allVisible = draft ? [...annotations, draft] : annotations;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-6">
      <div className="w-full max-w-4xl rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mr-2">
              Annotate & Crop Diagram
            </span>
            {(
              [
                { id: 'arrow', label: 'Arrow', Icon: ArrowUpRight },
                { id: 'circle', label: 'Circle', Icon: Circle },
                { id: 'rect', label: 'Box', Icon: Square },
                { id: 'freehand', label: 'Draw', Icon: Pencil },
                { id: 'text', label: 'Label', Icon: Type },
                { id: 'crop', label: 'Crop', Icon: Crop },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  tool === id
                    ? 'bg-blue-600 text-white'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Color & Stroke controls */}
        <div className="px-4 py-2 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4 bg-neutral-50 dark:bg-neutral-900/40">
          <div className="flex items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`w-5 h-5 rounded-full border ${
                  color === c
                    ? 'ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-neutral-900 border-white'
                    : 'border-neutral-300 dark:border-neutral-600'
                }`}
              />
            ))}
            <span className="ml-3 text-xs text-neutral-500">Width</span>
            <input
              type="range"
              min={1}
              max={8}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="w-20 accent-blue-600"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAnnotations((prev) => prev.slice(0, -1))}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo Stroke
            </button>
            {cropRect && (
              <button
                type="button"
                onClick={() => setCropRect(undefined)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Crop
              </button>
            )}
          </div>
        </div>

        {/* Drawing Stage */}
        <div className="flex-1 overflow-auto p-6 flex items-center justify-center bg-neutral-100 dark:bg-neutral-950">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative max-w-full max-h-[60vh] select-none cursor-crosshair shadow-lg rounded-lg overflow-hidden bg-white"
          >
            <img
              src={image.src}
              alt={image.caption || 'Annotate diagram'}
              draggable={false}
              style={
                cropRect
                  ? {
                      clipPath: `inset(${cropRect.y}% ${Math.max(0, 100 - cropRect.x - cropRect.w)}% ${Math.max(0, 100 - cropRect.y - cropRect.h)}% ${cropRect.x}%)`,
                    }
                  : undefined
              }
              className="max-h-[58vh] w-auto object-contain block pointer-events-none"
            />

            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <defs>
                <marker
                  id="annotator-arrow"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0,0 L6,3 L0,6 Z" fill="currentColor" />
                </marker>
              </defs>
              {allVisible.map((ann) => {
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
                      markerEnd="url(#annotator-arrow)"
                      style={{ color: ann.color }}
                    />
                  );
                }
                if (ann.type === 'circle' && ann.x1 !== undefined && ann.y1 !== undefined && ann.x2 !== undefined && ann.y2 !== undefined) {
                  return (
                    <ellipse
                      key={ann.id}
                      cx={(ann.x1 + ann.x2) / 2}
                      cy={(ann.y1 + ann.y2) / 2}
                      rx={Math.abs(ann.x2 - ann.x1) / 2}
                      ry={Math.abs(ann.y2 - ann.y1) / 2}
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
                    <text key={ann.id} x={ann.x1} y={ann.y1} fill={ann.color} fontSize="4.5" fontWeight="700">
                      {ann.text}
                    </text>
                  );
                }
                return null;
              })}
              {draftCrop && (
                <rect
                  x={draftCrop.x}
                  y={draftCrop.y}
                  width={draftCrop.w}
                  height={draftCrop.h}
                  fill="rgba(37, 99, 235, 0.15)"
                  stroke="#2563EB"
                  strokeWidth="0.6"
                  strokeDasharray="2 1"
                />
              )}
            </svg>

            {textInput && (
              <div
                style={{ left: `${textInput.x}%`, top: `${textInput.y}%` }}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute z-30 flex items-center gap-1 bg-white dark:bg-neutral-900 p-1 rounded shadow border border-neutral-300 dark:border-neutral-700"
              >
                <input
                  autoFocus
                  type="text"
                  value={textInput.value}
                  onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitText();
                    if (e.key === 'Escape') setTextInput(null);
                  }}
                  placeholder="Label..."
                  className="text-xs px-1.5 py-0.5 outline-none bg-transparent w-28"
                />
                <button
                  type="button"
                  onClick={commitText}
                  className="px-2 py-0.5 text-[11px] bg-blue-600 text-white rounded"
                >
                  Add
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({ annotations, cropRect });
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            Save Annotations
          </button>
        </div>
      </div>
    </div>
  );
};
