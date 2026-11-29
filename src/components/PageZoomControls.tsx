import { Maximize2, Minus, Plus } from 'lucide-react';
import React from 'react';

interface PageZoomControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitPage: () => void;
}

export const PageZoomControls: React.FC<PageZoomControlsProps> = ({
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitPage,
}) => {
  const pct = Math.round(zoom * 100);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="no-print absolute bottom-4 right-5 z-30 flex items-center gap-0.5 px-1.5 py-1 rounded-full border border-neutral-200/90 dark:border-neutral-700/90 bg-white/95 dark:bg-[#1E2128]/95 backdrop-blur-xs shadow-sm text-xs text-neutral-600 dark:text-neutral-300"
    >
      <button
        type="button"
        onClick={onZoomOut}
        disabled={pct <= 25}
        className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors"
        title="Zoom out (Ctrl/Cmd + -)"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={onResetZoom}
        className="px-2 py-0.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium tabular-nums text-[11px] min-w-[46px] text-center"
        title="Click to reset zoom to 100% (Ctrl/Cmd + 0)"
      >
        {pct}%
      </button>

      <button
        type="button"
        onClick={onZoomIn}
        disabled={pct >= 200}
        className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors"
        title="Zoom in (Ctrl/Cmd + +)"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>

      <div className="w-px h-3.5 bg-neutral-200 dark:bg-neutral-700 mx-0.5" />

      <button
        type="button"
        onClick={onFitPage}
        className="px-2 py-0.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
        title="Fit page width to screen"
      >
        <Maximize2 className="w-3 h-3" />
        <span>Fit</span>
      </button>
    </div>
  );
};
