import { ArrowLeft, GitFork, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { buildKnowledgeGraphData } from '../utils/backlinks';

interface SimPos {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function KnowledgeGraphView() {
  const { notes, folders, settings, openNote, setActiveView } = useAppStore();
  const { t } = useTranslation(settings.language);

  const [folderFilter, setFolderFilter] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [includeTagEdges, setIncludeTagEdges] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const draggingPanRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const draggingNodeRef = useRef<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const n of notes) {
      if (!n.isTrashed && !n.isArchived) {
        n.tags.forEach((tg) => s.add(tg));
      }
    }
    return Array.from(s).sort();
  }, [notes]);

  const graph = useMemo(
    () =>
      buildKnowledgeGraphData(notes, folders, {
        folderId: folderFilter || null,
        tag: tagFilter || null,
        includeTagEdges,
      }),
    [notes, folders, folderFilter, tagFilter, includeTagEdges]
  );

  // Compute deterministic force-directed layout positions when graph topology changes
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});

  useEffect(() => {
    const W = 920;
    const H = 620;
    const cx = W / 2;
    const cy = H / 2;
    const count = graph.nodes.length;
    if (count === 0) {
      setPositions({});
      return;
    }

    const sim = new Map<string, SimPos>();
    graph.nodes.forEach((node, idx) => {
      const angle = (idx / Math.max(1, count)) * Math.PI * 2;
      const radius = count === 1 ? 0 : Math.min(W, H) * (0.24 + (idx % 3) * 0.08);
      sim.set(node.id, {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
      });
    });

    // Run 110 quick relaxation iterations
    for (let iter = 0; iter < 110; iter++) {
      // Repulsion
      for (let i = 0; i < count; i++) {
        const a = sim.get(graph.nodes[i].id)!;
        for (let j = i + 1; j < count; j++) {
          const b = sim.get(graph.nodes[j].id)!;
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          const distSq = dx * dx + dy * dy + 0.01;
          const dist = Math.sqrt(distSq);
          const force = Math.min(18, 3400 / distSq);
          dx = (dx / dist) * force;
          dy = (dy / dist) * force;
          a.vx += dx;
          a.vy += dy;
          b.vx -= dx;
          b.vy -= dy;
        }
      }

      // Spring attraction along edges
      for (const edge of graph.edges) {
        const a = sim.get(edge.source);
        const b = sim.get(edge.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const targetLen = edge.kind === 'wikilink' ? 125 : 175;
        const pull = (dist - targetLen) * (edge.kind === 'wikilink' ? 0.045 : 0.02);
        const fx = (dx / dist) * pull;
        const fy = (dy / dist) * pull;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      // Gentle gravity toward center + damping
      for (const node of graph.nodes) {
        const p = sim.get(node.id)!;
        p.vx += (cx - p.x) * 0.014;
        p.vy += (cy - p.y) * 0.014;
        p.x += p.vx * 0.6;
        p.y += p.vy * 0.6;
        p.vx *= 0.72;
        p.vy *= 0.72;
      }
    }

    const out: Record<string, { x: number; y: number }> = {};
    sim.forEach((v, k) => {
      out[k] = { x: v.x, y: v.y };
    });
    setPositions(out);
  }, [graph]);

  const activeFocusId = hoveredId || selectedId;
  const connectedIds = useMemo(() => {
    const s = new Set<string>();
    if (!activeFocusId) return s;
    s.add(activeFocusId);
    for (const e of graph.edges) {
      if (e.source === activeFocusId) s.add(e.target);
      if (e.target === activeFocusId) s.add(e.source);
    }
    return s;
  }, [activeFocusId, graph.edges]);

  const selectedNode = selectedId ? graph.nodes.find((n) => n.id === selectedId) : null;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F8F9FB] dark:bg-[#121419]">
      {/* Header Bar */}
      <div className="shrink-0 h-13 px-4 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#181B22] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveView({ type: 'all' })}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Notes</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <GitFork className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <h1 className="text-sm font-semibold truncate">{t('knowledgeGraph')}</h1>
            <span className="text-xs text-neutral-500 tabular-nums whitespace-nowrap">
              {graph.nodes.length} nodes · {graph.edges.length} connections
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14161A]"
          >
            <option value="">{t('allFolders')}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.icon} {f.name}
              </option>
            ))}
          </select>

          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14161A]"
          >
            <option value="">{t('allTags')}</option>
            {allTags.map((tg) => (
              <option key={tg} value={tg}>
                #{tg}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300 px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={includeTagEdges}
              onChange={(e) => setIncludeTagEdges(e.target.checked)}
            />
            <span>Tag links</span>
          </label>

          <div className="flex items-center border border-neutral-200 dark:border-neutral-700 rounded-lg overflow-hidden bg-white dark:bg-[#14161A]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] tabular-nums text-neutral-600 dark:text-neutral-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
                setSelectedId(null);
              }}
              className="p-1.5 border-l border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              title="Reset view"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="relative flex-1 overflow-hidden">
        {graph.nodes.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-neutral-400 text-sm gap-2">
            <GitFork className="w-8 h-8 opacity-40" />
            <span>No notes match the current graph filters.</span>
          </div>
        ) : (
          <svg
            ref={svgRef}
            viewBox="0 0 920 620"
            className="w-full h-full select-none cursor-grab active:cursor-grabbing"
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.1 : -0.1;
              setZoom((z) => Math.max(0.4, Math.min(2.6, Number((z + delta).toFixed(2)))));
            }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('[data-node-id]')) return;
              draggingPanRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (draggingNodeRef.current && svgRef.current) {
                const rect = svgRef.current.getBoundingClientRect();
                const svgX = (((e.clientX - rect.left) / rect.width) * 920 - 460 - pan.x) / zoom + 460;
                const svgY = (((e.clientY - rect.top) / rect.height) * 620 - 310 - pan.y) / zoom + 310;
                const id = draggingNodeRef.current;
                setPositions((prev) => ({ ...prev, [id]: { x: svgX, y: svgY } }));
                return;
              }
              if (draggingPanRef.current) {
                const dx = e.clientX - draggingPanRef.current.startX;
                const dy = e.clientY - draggingPanRef.current.startY;
                setPan({
                  x: draggingPanRef.current.origX + dx,
                  y: draggingPanRef.current.origY + dy,
                });
              }
            }}
            onPointerUp={() => {
              draggingPanRef.current = null;
              draggingNodeRef.current = null;
            }}
          >
            <g transform={`translate(${460 + pan.x}, ${310 + pan.y}) scale(${zoom}) translate(-460, -310)`}>
              {/* Edges */}
              {graph.edges.map((edge, idx) => {
                const p1 = positions[edge.source];
                const p2 = positions[edge.target];
                if (!p1 || !p2) return null;
                const highlighted =
                  !activeFocusId ||
                  edge.source === activeFocusId ||
                  edge.target === activeFocusId;
                return (
                  <line
                    key={`${edge.source}-${edge.target}-${idx}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={edge.kind === 'wikilink' ? '#2563EB' : '#94A3B8'}
                    strokeWidth={edge.kind === 'wikilink' ? (highlighted ? 2 : 1.2) : 1}
                    strokeDasharray={edge.kind === 'tag' ? '4 4' : undefined}
                    strokeOpacity={highlighted ? (edge.kind === 'wikilink' ? 0.78 : 0.45) : 0.1}
                  />
                );
              })}

              {/* Nodes */}
              {graph.nodes.map((node) => {
                const pos = positions[node.id];
                if (!pos) return null;
                const isConnected = !activeFocusId || connectedIds.has(node.id);
                const isFocused = activeFocusId === node.id;
                const radius = Math.min(20, 9 + node.linkCount * 1.6);

                return (
                  <g
                    key={node.id}
                    data-node-id={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    style={{ opacity: isConnected ? 1 : 0.2, cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      draggingNodeRef.current = node.id;
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(node.id);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      openNote(node.id);
                    }}
                  >
                    {isFocused && (
                      <circle
                        r={radius + 6}
                        fill="none"
                        stroke={node.folderColor}
                        strokeWidth={2}
                        strokeOpacity={0.45}
                      />
                    )}
                    <circle
                      r={radius}
                      fill={node.folderColor}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                    <text
                      y={radius + 14}
                      textAnchor="middle"
                      className="text-[11px] font-medium fill-neutral-700 dark:fill-neutral-200 pointer-events-none"
                    >
                      {node.title.length > 26 ? `${node.title.slice(0, 25)}…` : node.title}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        )}

        {/* Selected Node Inspector */}
        {selectedNode && (
          <div className="absolute right-4 bottom-4 w-72 bg-white dark:bg-[#1B1E25] border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-lg p-3.5 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base">{selectedNode.icon}</span>
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate text-neutral-900 dark:text-neutral-100">
                    {selectedNode.title}
                  </div>
                  <div className="text-[11px] text-neutral-500 truncate">
                    {selectedNode.folderName} · {selectedNode.linkCount} connections
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openNote(selectedNode.id)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 text-white hover:bg-blue-700 font-medium shrink-0"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Open</span>
              </button>
            </div>
            {selectedNode.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5 text-[11px] text-neutral-500">
                {selectedNode.tags.map((tg) => (
                  <span key={tg}>#{tg}</span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="absolute left-4 bottom-4 px-3 py-1.5 rounded-lg bg-white/90 dark:bg-[#1B1E25]/90 border border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-500 pointer-events-none">
          Click node to inspect connections · Double-click to open · Drag nodes or canvas · Scroll to zoom
        </div>
      </div>
    </div>
  );
}
