import type { Editor } from '@tiptap/react';
import type {
  FloatingImage,
  Folder,
  HighYieldNoteCache,
  Note,
  NoteAiContextPayload,
} from '../types/remonote';

const GENERIC_ROOT_CONTAINER_RE =
  /^(medical\s*school|med\s*school|school|medicine|universidad|faculty|notebook|notes|workspace)$/i;

export interface NoteHierarchyInfo {
  notebookId: string | null;
  notebookName: string;
  subjectId: string | null;
  subjectName: string;
  topicName: string;
}

export function resolveNoteHierarchy(note: Note, folders: Folder[]): NoteHierarchyInfo {
  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const lineage: Folder[] = [];
  const visited = new Set<string>();
  let cursorId = note.folderId;
  while (cursorId && !visited.has(cursorId)) {
    visited.add(cursorId);
    const f = folderMap.get(cursorId);
    if (!f) break;
    lineage.unshift(f);
    cursorId = f.parentId;
  }

  let notebookFolder: Folder | null = null;
  let subjectFolder: Folder | null = null;

  if (lineage.length >= 2) {
    if (GENERIC_ROOT_CONTAINER_RE.test(lineage[0].name.trim())) {
      notebookFolder = lineage[0];
      subjectFolder = lineage[1];
    } else {
      notebookFolder = lineage[0];
      subjectFolder = lineage[0];
    }
  } else if (lineage.length === 1) {
    notebookFolder = lineage[0];
    subjectFolder = lineage[0];
  }

  let subjectName = subjectFolder?.name || '';
  if (!subjectName) {
    const matchedTagFolder = folders.find((f) =>
      note.tags.some((tg) => tg.toLowerCase() === f.name.toLowerCase())
    );
    if (matchedTagFolder) {
      subjectFolder = matchedTagFolder;
      subjectName = matchedTagFolder.name;
    } else {
      subjectName = 'General Medicine';
    }
  }

  const notebookName = notebookFolder?.name || 'Personal Notebook';
  const topicName =
    note.title?.trim() && !/^untitled/i.test(note.title.trim())
      ? note.title.trim()
      : lineage[lineage.length - 1]?.name || note.tags[0] || 'Core Clinical Concepts';

  return {
    notebookId: notebookFolder?.id ?? null,
    notebookName,
    subjectId: subjectFolder?.id ?? null,
    subjectName,
    topicName,
  };
}

function extractTablesTextFromTipTapDoc(contentJSON: Record<string, unknown> | undefined): string {
  if (!contentJSON) return '';
  const blocks = Array.isArray((contentJSON as any).content) ? ((contentJSON as any).content as any[]) : [];
  const tables: string[] = [];

  const plainText = (node: any): string => {
    if (!node) return '';
    if (node.type === 'text') return node.text || '';
    if (Array.isArray(node.content)) return node.content.map(plainText).join('');
    return '';
  };

  for (const b of blocks) {
    if (b?.type === 'table' && Array.isArray(b.content)) {
      const rowLines = b.content.map((row: any) => {
        const cells = Array.isArray(row.content)
          ? row.content.map((cell: any) => plainText(cell).replace(/\s+/g, ' ').trim())
          : [];
        return `| ${cells.join(' | ')} |`;
      });
      if (rowLines.length > 0) {
        tables.push(rowLines.join('\n'));
      }
    }
  }
  return tables.join('\n\n').slice(0, 3500);
}

export function extractEditorAiContext(params: {
  note: Note;
  editor: Editor | null;
  folders: Folder[];
  allNotes: Note[];
  highYieldCacheByNote: Record<string, HighYieldNoteCache>;
  selectedImage?: FloatingImage | null;
}): NoteAiContextPayload {
  const { note, editor, folders, allNotes, highYieldCacheByNote, selectedImage } = params;
  const hierarchy = resolveNoteHierarchy(note, folders);
  const currentFolder = note.folderId ? folders.find((f) => f.id === note.folderId) : null;

  let selectedText = '';
  let surroundingText = '';
  let sectionText = '';
  let fullNoteText = note.contentText || '';
  let headingPath: string[] = [];
  let sourceBlockId: string | null = null;
  let hasSelectionRange = false;

  if (editor && !editor.isDestroyed) {
    const { state } = editor;
    const { from, to, empty } = state.selection;
    hasSelectionRange = !empty;

    if (!empty) {
      selectedText = state.doc.textBetween(from, to, '\n').trim();
    }

    fullNoteText = editor.getText({ blockSeparator: '\n' }).trim() || note.contentText || '';

    // Collect top-level blocks with positions to derive heading path, current section & surrounding paragraphs
    const topBlocks: Array<{
      pos: number;
      end: number;
      type: string;
      level: number;
      text: string;
      blockId: string | null;
    }> = [];

    state.doc.forEach((child, offset) => {
      topBlocks.push({
        pos: offset,
        end: offset + child.nodeSize,
        type: child.type.name,
        level: typeof child.attrs?.level === 'number' ? child.attrs.level : 0,
        text: child.textContent.trim(),
        blockId: typeof child.attrs?.blockId === 'string' ? child.attrs.blockId : null,
      });
    });

    let activeBlockIdx = topBlocks.findIndex((b) => from >= b.pos && from <= b.end);
    if (activeBlockIdx === -1 && topBlocks.length > 0) activeBlockIdx = 0;

    if (activeBlockIdx >= 0) {
      sourceBlockId = topBlocks[activeBlockIdx].blockId;

      // Nearest surrounding blocks (-2..+2)
      const startSur = Math.max(0, activeBlockIdx - 2);
      const endSur = Math.min(topBlocks.length - 1, activeBlockIdx + 2);
      surroundingText = topBlocks
        .slice(startSur, endSur + 1)
        .map((b) => b.text)
        .filter(Boolean)
        .join('\n\n');

      // Heading path up to activeBlockIdx
      const stack: Array<{ level: number; text: string }> = [];
      let sectionHeadingIdx = -1;
      for (let i = 0; i <= activeBlockIdx; i += 1) {
        const blk = topBlocks[i];
        if (blk.type === 'heading' && blk.text) {
          while (stack.length > 0 && stack[stack.length - 1].level >= blk.level) {
            stack.pop();
          }
          stack.push({ level: blk.level, text: blk.text });
          sectionHeadingIdx = i;
        }
      }
      headingPath = stack.map((h) => h.text);

      // Extract active section from nearest heading until next heading of <= level
      if (sectionHeadingIdx >= 0) {
        const secLevel = topBlocks[sectionHeadingIdx].level;
        let secEnd = topBlocks.length;
        for (let j = sectionHeadingIdx + 1; j < topBlocks.length; j += 1) {
          if (topBlocks[j].type === 'heading' && topBlocks[j].level <= secLevel) {
            secEnd = j;
            break;
          }
        }
        sectionText = topBlocks
          .slice(sectionHeadingIdx, secEnd)
          .map((b) => b.text)
          .filter(Boolean)
          .join('\n\n');
      } else {
        sectionText = surroundingText;
      }
    }
  }

  const tablesText = extractTablesTextFromTipTapDoc(note.contentJSON);
  const hyItems = highYieldCacheByNote[note.id]?.items || [];
  const highYieldPoints = hyItems
    .slice(0, 20)
    .map((it) => it.fullText.trim())
    .filter(Boolean);

  // Build concise summary of peer notes in the same subject
  const subjectNotesSummary = allNotes
    .filter((n) => !n.isTrashed && n.id !== note.id)
    .filter((n) => {
      const h = resolveNoteHierarchy(n, folders);
      return (
        (hierarchy.subjectId && h.subjectId === hierarchy.subjectId) ||
        h.subjectName.toLowerCase() === hierarchy.subjectName.toLowerCase()
      );
    })
    .slice(0, 6)
    .map((n) => `• ${n.title}: ${(n.contentText || '').slice(0, 320)}`)
    .join('\n');

  return {
    noteId: note.id,
    noteTitle: note.title || 'Untitled Note',
    notebookId: hierarchy.notebookId,
    notebookName: hierarchy.notebookName,
    subjectId: hierarchy.subjectId,
    subjectName: hierarchy.subjectName,
    topic: hierarchy.topicName,
    folderName: currentFolder?.name || hierarchy.subjectName,
    headingPath,
    selectedText,
    surroundingText: surroundingText.slice(0, 3500),
    sectionText: sectionText.slice(0, 5000),
    fullNoteText: fullNoteText.slice(0, 12000),
    tablesText,
    highYieldPoints,
    subjectNotesSummary: subjectNotesSummary.slice(0, 3500),
    sourceBlockId,
    selectedImage: selectedImage
      ? {
          id: selectedImage.id,
          src: selectedImage.src,
          caption: selectedImage.caption,
          ocrText: selectedImage.ocrText,
          annotations: selectedImage.annotations || [],
          cropRect: selectedImage.cropRect,
        }
      : null,
    hasSelectionRange,
    capturedAt: Date.now(),
  };
}

export function buildContextFromNoteAndBullet(params: {
  note: Note;
  bulletText: string;
  subtopicTitle?: string;
  folders: Folder[];
  allNotes: Note[];
  highYieldCacheByNote: Record<string, HighYieldNoteCache>;
  sourceBlockId?: string | null;
}): NoteAiContextPayload {
  const base = extractEditorAiContext({
    note: params.note,
    editor: null,
    folders: params.folders,
    allNotes: params.allNotes,
    highYieldCacheByNote: params.highYieldCacheByNote,
    selectedImage: null,
  });

  return {
    ...base,
    selectedText: params.bulletText,
    headingPath: params.subtopicTitle ? [params.subtopicTitle] : base.headingPath,
    sourceBlockId: params.sourceBlockId ?? null,
    hasSelectionRange: true,
  };
}
