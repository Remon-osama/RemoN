import type { Folder, Note } from '../types/remonote';

export interface WikiLinkRef {
  noteId?: string;
  label: string;
}

export interface BacklinkEntry {
  sourceNote: Note;
  snippet: string;
}

export interface RelatedNoteEntry {
  note: Note;
  reason: 'backlink' | 'outlink' | 'shared-tag' | 'same-folder';
  score: number;
  detail: string;
}

export interface GraphNode {
  id: string;
  title: string;
  icon: string;
  folderId: string | null;
  folderName: string;
  folderColor: string;
  tags: string[];
  linkCount: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  kind: 'wikilink' | 'tag';
  label?: string;
}

/**
 * Extract all [[WikiLinks]] from ProseMirror JSON (both custom wikiLink nodes and raw [[...]] syntax).
 */
export function extractWikiLinksFromJSON(contentJSON: Record<string, unknown>): WikiLinkRef[] {
  const refs: WikiLinkRef[] = [];
  const seen = new Set<string>();

  const walk = (node: any) => {
    if (!node) return;
    if (node.type === 'wikiLink' && node.attrs) {
      const noteId = typeof node.attrs.noteId === 'string' ? node.attrs.noteId : undefined;
      const label = typeof node.attrs.label === 'string' ? node.attrs.label : '';
      const key = `${noteId || ''}:${label.toLowerCase()}`;
      if (label && !seen.has(key)) {
        seen.add(key);
        refs.push({ noteId, label });
      }
    } else if (node.type === 'text' && typeof node.text === 'string') {
      const regex = /\[\[([^[\]]+)\]\]/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(node.text)) !== null) {
        const label = match[1].trim();
        if (label && !seen.has(`:${label.toLowerCase()}`)) {
          seen.add(`:${label.toLowerCase()}`);
          refs.push({ label });
        }
      }
    }
    if (Array.isArray(node.content)) {
      node.content.forEach(walk);
    }
  };

  walk(contentJSON);
  return refs;
}

export function resolveWikiLinkTarget(ref: WikiLinkRef, allNotes: Note[]): Note | undefined {
  const active = allNotes.filter((n) => !n.isTrashed);
  if (ref.noteId) {
    const byId = active.find((n) => n.id === ref.noteId);
    if (byId) return byId;
  }
  const cleanLabel = ref.label.trim().toLowerCase();
  if (!cleanLabel) return undefined;
  return active.find((n) => n.title.trim().toLowerCase() === cleanLabel);
}

function findSnippetForTarget(sourceNote: Note, targetTitle: string): string {
  const text = sourceNote.contentText || '';
  if (!text) return sourceNote.subtitle || '';
  const idx = text.toLowerCase().indexOf(targetTitle.toLowerCase());
  if (idx === -1) return text.slice(0, 110);
  const start = Math.max(0, idx - 40);
  const end = Math.min(text.length, idx + targetTitle.length + 70);
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
}

export function getBacklinksForNote(targetNote: Note, allNotes: Note[]): BacklinkEntry[] {
  const active = allNotes.filter((n) => !n.isTrashed && n.id !== targetNote.id);
  const targetTitleLower = targetNote.title.trim().toLowerCase();
  const backlinks: BacklinkEntry[] = [];

  for (const candidate of active) {
    const refs = extractWikiLinksFromJSON(candidate.contentJSON);
    const matches = refs.some(
      (r) =>
        r.noteId === targetNote.id ||
        (targetTitleLower && r.label.trim().toLowerCase() === targetTitleLower)
    );
    if (matches) {
      backlinks.push({
        sourceNote: candidate,
        snippet: findSnippetForTarget(candidate, targetNote.title),
      });
    }
  }

  return backlinks;
}

export function getRelatedNotes(targetNote: Note, allNotes: Note[]): RelatedNoteEntry[] {
  const active = allNotes.filter((n) => !n.isTrashed && n.id !== targetNote.id);
  const backlinkSet = new Set(getBacklinksForNote(targetNote, allNotes).map((b) => b.sourceNote.id));
  const outRefs = extractWikiLinksFromJSON(targetNote.contentJSON);
  const outlinkSet = new Set(
    outRefs
      .map((r) => resolveWikiLinkTarget(r, allNotes)?.id)
      .filter((id): id is string => Boolean(id))
  );
  const targetTags = new Set(targetNote.tags.map((t) => t.toLowerCase()));

  const related: RelatedNoteEntry[] = [];
  for (const n of active) {
    if (backlinkSet.has(n.id)) {
      related.push({ note: n, reason: 'backlink', score: 100, detail: 'References this note' });
      continue;
    }
    if (outlinkSet.has(n.id)) {
      related.push({ note: n, reason: 'outlink', score: 90, detail: 'Linked from this note' });
      continue;
    }
    const shared = n.tags.filter((t) => targetTags.has(t.toLowerCase()));
    if (shared.length > 0) {
      related.push({
        note: n,
        reason: 'shared-tag',
        score: 40 + shared.length * 10,
        detail: `Shared: ${shared.slice(0, 2).map((t) => `#${t}`).join(' ')}`,
      });
      continue;
    }
    if (targetNote.folderId && n.folderId === targetNote.folderId) {
      related.push({ note: n, reason: 'same-folder', score: 20, detail: 'Same folder' });
    }
  }

  return related.sort((a, b) => b.score - a.score).slice(0, 12);
}

export function buildKnowledgeGraphData(
  allNotes: Note[],
  folders: Folder[],
  options?: { folderId?: string | null; tag?: string | null; includeTagEdges?: boolean }
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const active = allNotes.filter((n) => !n.isTrashed && !n.isArchived);

  // Collect folder subtree if folder filter active
  let allowedFolders: Set<string> | null = null;
  if (options?.folderId) {
    allowedFolders = new Set([options.folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        if (f.parentId && allowedFolders.has(f.parentId) && !allowedFolders.has(f.id)) {
          allowedFolders.add(f.id);
          added = true;
        }
      }
    }
  }

  const filteredNotes = active.filter((n) => {
    if (allowedFolders && (!n.folderId || !allowedFolders.has(n.folderId))) return false;
    if (options?.tag && !n.tags.includes(options.tag)) return false;
    return true;
  });

  const noteSet = new Set(filteredNotes.map((n) => n.id));
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();
  const linkCounts = new Map<string, number>();

  for (const n of filteredNotes) {
    const refs = extractWikiLinksFromJSON(n.contentJSON);
    for (const ref of refs) {
      const target = resolveWikiLinkTarget(ref, filteredNotes);
      if (target && target.id !== n.id && noteSet.has(target.id)) {
        const key = `${n.id}->${target.id}:wikilink`;
        if (!edgeKeys.has(key)) {
          edgeKeys.add(key);
          edges.push({ source: n.id, target: target.id, kind: 'wikilink', label: ref.label });
          linkCounts.set(n.id, (linkCounts.get(n.id) || 0) + 1);
          linkCounts.set(target.id, (linkCounts.get(target.id) || 0) + 1);
        }
      }
    }
  }

  if (options?.includeTagEdges !== false) {
    for (let i = 0; i < filteredNotes.length; i++) {
      for (let j = i + 1; j < filteredNotes.length; j++) {
        const a = filteredNotes[i];
        const b = filteredNotes[j];
        const sharedTag = a.tags.find((t) => b.tags.includes(t));
        if (sharedTag) {
          const hasWiki =
            edgeKeys.has(`${a.id}->${b.id}:wikilink`) ||
            edgeKeys.has(`${b.id}->${a.id}:wikilink`);
          if (!hasWiki) {
            edges.push({ source: a.id, target: b.id, kind: 'tag', label: `#${sharedTag}` });
            linkCounts.set(a.id, (linkCounts.get(a.id) || 0) + 1);
            linkCounts.set(b.id, (linkCounts.get(b.id) || 0) + 1);
          }
        }
      }
    }
  }

  const nodes: GraphNode[] = filteredNotes.map((n) => {
    const fld = n.folderId ? folderMap.get(n.folderId) : undefined;
    return {
      id: n.id,
      title: n.title || 'Untitled Note',
      icon: n.icon || '📝',
      folderId: n.folderId,
      folderName: fld?.name || 'Unfiled',
      folderColor: fld?.color || '#64748B',
      tags: n.tags,
      linkCount: linkCounts.get(n.id) || 0,
    };
  });

  return { nodes, edges };
}
