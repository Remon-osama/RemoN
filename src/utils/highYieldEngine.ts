import type {
  Folder,
  HighYieldBulletNode,
  HighYieldMarkKind,
  HighYieldNoteCache,
  HighYieldOverrides,
  HighYieldRawItem,
  HighYieldSubjectGroup,
  HighYieldSubtopicGroup,
  HighYieldTopicGroup,
  Note,
} from '../types/remonote';

const LS_HIGH_YIELD_CACHE_KEY = 'remonote-high-yield-cache-v1';
const LS_HIGH_YIELD_OVERRIDES_KEY = 'remonote-high-yield-overrides-v1';
const LS_RIBBON_HIDDEN_KEY = 'remonote-ribbon-hidden';

interface TipTapMark {
  type?: string;
  attrs?: Record<string, unknown>;
}

interface TipTapNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: TipTapMark[];
  content?: TipTapNode[];
}

export function loadRibbonHiddenFlag(): boolean | null {
  try {
    const raw = window.localStorage.getItem(LS_RIBBON_HIDDEN_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function saveRibbonHiddenFlag(hidden: boolean): void {
  try {
    window.localStorage.setItem(LS_RIBBON_HIDDEN_KEY, hidden ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function loadHighYieldCache(): Record<string, HighYieldNoteCache> {
  try {
    const raw = window.localStorage.getItem(LS_HIGH_YIELD_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, HighYieldNoteCache>) : {};
  } catch {
    return {};
  }
}

export function saveHighYieldCache(cache: Record<string, HighYieldNoteCache>): void {
  try {
    window.localStorage.setItem(LS_HIGH_YIELD_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

export function loadHighYieldOverrides(): HighYieldOverrides {
  try {
    const raw = window.localStorage.getItem(LS_HIGH_YIELD_OVERRIDES_KEY);
    if (!raw) return { noteAssignments: {}, entryEdits: {} };
    const parsed = JSON.parse(raw) as Partial<HighYieldOverrides>;
    return {
      noteAssignments:
        parsed?.noteAssignments && typeof parsed.noteAssignments === 'object'
          ? parsed.noteAssignments
          : {},
      entryEdits:
        parsed?.entryEdits && typeof parsed.entryEdits === 'object' ? parsed.entryEdits : {},
    };
  } catch {
    return { noteAssignments: {}, entryEdits: {} };
  }
}

export function saveHighYieldOverrides(overrides: HighYieldOverrides): void {
  try {
    window.localStorage.setItem(LS_HIGH_YIELD_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage quota errors
  }
}

function getInlinePlainText(node: TipTapNode): string {
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return ' ';
  if (node.type === 'wikiLink') {
    const label = typeof node.attrs?.label === 'string' ? node.attrs.label : '';
    return label;
  }
  if (Array.isArray(node.content)) {
    return node.content.map(getInlinePlainText).join('');
  }
  return '';
}

function getNodeFirstParagraphText(node: TipTapNode): string {
  if (!Array.isArray(node.content)) return '';
  for (const child of node.content) {
    if (child.type === 'paragraph' || child.type === 'heading') {
      return getInlinePlainText(child).replace(/\s+/g, ' ').trim();
    }
  }
  return '';
}

interface MarkedSpan {
  start: number;
  end: number;
  text: string;
  highlightColor: string | null;
  textColor: string | null;
}

function extractInlineMarkedSpans(
  nodes: TipTapNode[] | undefined
): { plainText: string; spans: MarkedSpan[] } {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return { plainText: '', spans: [] };
  }

  let plainText = '';
  const rawSpans: MarkedSpan[] = [];

  const visitInline = (node: TipTapNode) => {
    if (node.type === 'text') {
      const txt = node.text || '';
      const start = plainText.length;
      plainText += txt;
      const end = plainText.length;

      let highlightColor: string | null = null;
      let textColor: string | null = null;
      if (Array.isArray(node.marks)) {
        for (const m of node.marks) {
          if (m.type === 'highlight') {
            highlightColor =
              typeof m.attrs?.color === 'string' && m.attrs.color.trim()
                ? m.attrs.color.trim()
                : '#FEF08A';
          } else if (m.type === 'textStyle') {
            const c = typeof m.attrs?.color === 'string' ? m.attrs.color.trim() : '';
            if (c && c.toLowerCase() !== 'inherit' && c.toLowerCase() !== 'initial') {
              textColor = c;
            }
          }
        }
      }

      if ((highlightColor || textColor) && txt.trim().length > 0) {
        rawSpans.push({
          start,
          end,
          text: txt,
          highlightColor,
          textColor,
        });
      }
      return;
    }

    if (node.type === 'hardBreak') {
      plainText += '\n';
      return;
    }

    if (node.type === 'wikiLink') {
      const label = typeof node.attrs?.label === 'string' ? node.attrs.label : '';
      plainText += label;
      return;
    }

    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        visitInline(child);
      }
    }
  };

  for (const n of nodes) visitInline(n);

  // Merge adjacent spans separated only by tiny whitespace when they have marks
  const merged: MarkedSpan[] = [];
  for (const sp of rawSpans) {
    const prev = merged[merged.length - 1];
    if (prev && sp.start - prev.end <= 2 && /^\s*$/.test(plainText.slice(prev.end, sp.start))) {
      prev.end = sp.end;
      prev.text = plainText.slice(prev.start, prev.end);
      if (!prev.highlightColor && sp.highlightColor) prev.highlightColor = sp.highlightColor;
      if (!prev.textColor && sp.textColor) prev.textColor = sp.textColor;
    } else {
      merged.push({ ...sp });
    }
  }

  return { plainText, spans: merged };
}

function splitSentencesWithBounds(text: string): Array<{ start: number; end: number; text: string }> {
  if (!text.trim()) return [];
  const bounds: Array<{ start: number; end: number; text: string }> = [];
  // Split at sentence endings (. ! ?) followed by space/newline or hard line breaks, keeping decimal numbers & abbreviations intact
  const regex = /(?<!\b(?:e\.g|i\.e|vs|Dr|Fig|approx|max|min|\d))([.!?]+|\n+)\s+/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const end = match.index + match[1].length;
    const slice = text.slice(lastIdx, end).trim();
    if (slice) {
      const trimmedStart = lastIdx + text.slice(lastIdx, end).indexOf(slice);
      bounds.push({ start: trimmedStart, end: trimmedStart + slice.length, text: slice });
    }
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) {
    const tail = text.slice(lastIdx).trim();
    if (tail) {
      const trimmedStart = lastIdx + text.slice(lastIdx).indexOf(tail);
      bounds.push({ start: trimmedStart, end: trimmedStart + tail.length, text: tail });
    }
  }
  return bounds.length ? bounds : [{ start: 0, end: text.length, text: text.trim() }];
}

/**
 * Incrementally extracts all highlighted or color-marked high-yield items for a single note.
 */
export function extractHighYieldItemsForNote(note: Note): HighYieldRawItem[] {
  if (note.isTrashed || !note.contentJSON) return [];

  const items: HighYieldRawItem[] = [];
  const doc = note.contentJSON as TipTapNode;
  const headingStack: Array<{ level: number; text: string }> = [];
  let blockSeq = 0;
  let orderInNote = 0;

  const fallbackBlockId = (kind: string) => {
    blockSeq += 1;
    return `blk-${note.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6)}-${kind}-${blockSeq}`;
  };

  const recordTextblock = (
    node: TipTapNode,
    blockId: string,
    calloutTitle: string | null,
    listParentText: string | null
  ) => {
    const { plainText, spans } = extractInlineMarkedSpans(node.content);
    if (spans.length === 0 || !plainText.trim()) return;

    const sentences = splitSentencesWithBounds(plainText);
    const matchedSentences = new Map<
      number,
      {
        spans: MarkedSpan[];
        sent: { start: number; end: number; text: string };
      }
    >();

    for (const sp of spans) {
      // Find sentence(s) overlapping this span
      let matched = false;
      sentences.forEach((sent, sIdx) => {
        if (sp.end > sent.start && sp.start < sent.end) {
          matched = true;
          const bucket = matchedSentences.get(sIdx) || { spans: [], sent };
          bucket.spans.push(sp);
          matchedSentences.set(sIdx, bucket);
        }
      });
      if (!matched && sentences.length > 0) {
        const bucket = matchedSentences.get(0) || { spans: [], sent: sentences[0] };
        bucket.spans.push(sp);
        matchedSentences.set(0, bucket);
      }
    }

    Array.from(matchedSentences.entries())
      .sort((a, b) => a[0] - b[0])
      .forEach(([sIdx, { spans: sentSpans, sent }]) => {
        const combinedMarked = sentSpans
          .map((s) => s.text.trim())
          .filter(Boolean)
          .join(' · ');
        const cleanSentence = sent.text.replace(/\s+/g, ' ').trim();
        if (!cleanSentence) return;

        const firstSpan = sentSpans[0];
        const hasHighlight = sentSpans.some((s) => Boolean(s.highlightColor));
        const hasColor = sentSpans.some((s) => Boolean(s.textColor));
        const markKind: HighYieldMarkKind =
          hasHighlight && hasColor ? 'both' : hasHighlight ? 'highlight' : 'color';

        const highlightColor = sentSpans.find((s) => s.highlightColor)?.highlightColor || null;
        const textColor = sentSpans.find((s) => s.textColor)?.textColor || null;

        // If marked portion is a complete phrase or covers >= 55% of the sentence, use it directly;
        // otherwise include the full sentence for clinical completeness while preserving markedText.
        const markedWordCount = combinedMarked.split(/\s+/).filter(Boolean).length;
        const coverage = cleanSentence.length > 0 ? combinedMarked.length / cleanSentence.length : 1;
        const useMarkedOnly =
          sentSpans.length === 1 && (coverage >= 0.55 || markedWordCount >= 6 || combinedMarked.length >= 34);

        const fullText = useMarkedOnly ? combinedMarked : cleanSentence;
        const headingPath = headingStack.map((h) => h.text).filter(Boolean);

        orderInNote += 1;
        items.push({
          id: `${note.id}::${blockId}::${sIdx}`,
          noteId: note.id,
          blockId,
          sentenceIndex: sIdx,
          charOffset: firstSpan.start,
          markedText: combinedMarked || cleanSentence,
          fullText,
          headingPath,
          listParentText,
          calloutTitle,
          markKind,
          highlightColor,
          textColor,
          orderInNote,
        });
      });
  };

  const walkNode = (
    node: TipTapNode,
    ctx: { calloutTitle: string | null; listParentText: string | null }
  ) => {
    const type = node.type || '';
    const nodeBlockId =
      typeof node.attrs?.blockId === 'string' && node.attrs.blockId
        ? node.attrs.blockId
        : fallbackBlockId(type || 'n');

    if (type === 'heading') {
      const level = typeof node.attrs?.level === 'number' ? node.attrs.level : 1;
      const text = getInlinePlainText(node).replace(/\s+/g, ' ').trim();
      while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= level) {
        headingStack.pop();
      }
      if (text) {
        headingStack.push({ level, text });
      }
      // Also capture heading if the heading text itself was highlighted/colored (rare but supported)
      const { spans } = extractInlineMarkedSpans(node.content);
      if (spans.length > 0 && text) {
        recordTextblock(node, nodeBlockId, ctx.calloutTitle, ctx.listParentText);
      }
      return;
    }

    if (type === 'paragraph') {
      recordTextblock(node, nodeBlockId, ctx.calloutTitle, ctx.listParentText);
      return;
    }

    if (type === 'callout') {
      const calloutTitle =
        typeof node.attrs?.title === 'string' && node.attrs.title.trim()
          ? node.attrs.title.trim()
          : 'Clinical Pearl';
      if (Array.isArray(node.content)) {
        for (const child of node.content) {
          walkNode(child, { ...ctx, calloutTitle });
        }
      }
      return;
    }

    if (type === 'listItem' || type === 'taskItem') {
      const ownText = getNodeFirstParagraphText(node);
      if (Array.isArray(node.content)) {
        node.content.forEach((child, idx) => {
          const childType = child.type || '';
          if (childType === 'bulletList' || childType === 'orderedList' || childType === 'taskList') {
            walkNode(child, {
              ...ctx,
              listParentText: ownText || ctx.listParentText,
            });
          } else {
            // If first paragraph has blockId use it, otherwise pass parent listItem blockId fallback
            const patchedChild =
              idx === 0 && (!child.attrs || !child.attrs.blockId)
                ? { ...child, attrs: { ...(child.attrs || {}), blockId: nodeBlockId } }
                : child;
            walkNode(patchedChild, ctx);
          }
        });
      }
      return;
    }

    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walkNode(child, ctx);
      }
    }
  };

  walkNode(doc, { calloutTitle: null, listParentText: null });
  return items;
}

export function buildInitialHighYieldCache(
  notes: Note[],
  existingCache: Record<string, HighYieldNoteCache>
): Record<string, HighYieldNoteCache> {
  const next: Record<string, HighYieldNoteCache> = {};
  for (const n of notes) {
    if (n.isTrashed) continue;
    const cached = existingCache[n.id];
    if (cached && cached.noteUpdatedAt === n.updatedAt) {
      next[n.id] = cached;
    } else {
      next[n.id] = {
        noteId: n.id,
        noteUpdatedAt: n.updatedAt,
        items: extractHighYieldItemsForNote(n),
      };
    }
  }
  return next;
}

function getFolderLineage(folderId: string | null, folderMap: Map<string, Folder>): Folder[] {
  const lineage: Folder[] = [];
  let cursor = folderId;
  const visited = new Set<string>();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const f = folderMap.get(cursor);
    if (!f) break;
    lineage.unshift(f);
    cursor = f.parentId;
  }
  return lineage;
}

const GENERIC_ROOT_CONTAINER_RE =
  /^(medical\s*school|med\s*school|school|medicine|universidad|faculty|notebook|notes|workspace)$/i;

function resolveNoteSubjectAndTopic(
  note: Note,
  folderMap: Map<string, Folder>,
  overrides: HighYieldOverrides
): {
  subjectName: string;
  subjectIcon: string;
  subjectColor: string;
  topicName: string;
  folderLabel: string | null;
  isManualTopic: boolean;
} {
  const manual = overrides.noteAssignments[note.id];
  const lineage = getFolderLineage(note.folderId, folderMap);

  let subjectFolder: Folder | null = null;
  let subFolder: Folder | null = null;

  if (lineage.length >= 2 && GENERIC_ROOT_CONTAINER_RE.test(lineage[0].name.trim())) {
    subjectFolder = lineage[1];
    subFolder = lineage.length >= 3 ? lineage[lineage.length - 1] : null;
  } else if (lineage.length >= 1) {
    subjectFolder = lineage[0];
    subFolder = lineage.length >= 2 ? lineage[lineage.length - 1] : null;
  }

  let subjectName = manual?.subjectName?.trim() || subjectFolder?.name || '';
  if (!subjectName) {
    // Infer clean subject from tags matching existing folders if note is unfiled
    const matchedTagFolder = Array.from(folderMap.values()).find((f) =>
      note.tags.some((tg) => tg.toLowerCase() === f.name.toLowerCase())
    );
    subjectFolder = matchedTagFolder || null;
    subjectName = matchedTagFolder?.name || 'General Medicine';
  }

  const cleanTitle = note.title.trim();
  const isUntitled = !cleanTitle || /^untitled/i.test(cleanTitle);
  const topicName =
    manual?.topicName?.trim() ||
    (!isUntitled ? cleanTitle : subFolder?.name || note.tags[0] || 'Core Clinical Concepts');

  return {
    subjectName,
    subjectIcon: subjectFolder?.icon || (subjectName === 'General Medicine' ? '📚' : '🩺'),
    subjectColor: subjectFolder?.color || '#2563EB',
    topicName,
    folderLabel: subFolder ? subFolder.name : null,
    isManualTopic: Boolean(manual?.topicName || manual?.subjectName),
  };
}

function inferClinicalSubtopic(text: string): string {
  const lower = text.toLowerCase();
  if (
    /\b(contraindicat|avoid|caution|adverse|side effect|toxicity|black box|warning)\b/.test(lower)
  ) {
    return 'Contraindications & Safety';
  }
  if (
    /\b(treat|therapy|drug|dose|mg|blocker|inhibitor|agonist|antagonist|pharmacolog|management|first-line|rate control|anticoagul)\b/.test(
      lower
    )
  ) {
    return 'Pharmacology & Management';
  }
  if (
    /\b(diagnos|ecg|ekg|interval|criteria|score|biopsy|x-ray|ct|mri|troponin|bnp|lab|serum|findings)\b/.test(
      lower
    )
  ) {
    return 'Diagnostics & Criteria';
  }
  if (
    /\b(present|symptom|sign|dyspnea|pain|murmur|fever|rash|edema|manifestation|exam)\b/.test(lower)
  ) {
    return 'Clinical Manifestations';
  }
  if (
    /\b(pathophys|mechanis|etiolog|cause|originate|pathway|conduction|node|velocity|delay)\b/.test(
      lower
    )
  ) {
    return 'Pathophysiology & Mechanisms';
  }
  return 'Key Clinical Concepts';
}

function cleanHeadingTitle(raw: string): string {
  return raw.replace(/^\d+\.\s+/, '').trim();
}

function resolveItemSubtopic(raw: HighYieldRawItem, overrideSubtopic?: string): string {
  if (overrideSubtopic?.trim()) return overrideSubtopic.trim();
  if (raw.calloutTitle?.trim()) return raw.calloutTitle.trim();
  if (raw.headingPath.length > 0) {
    // Use the most specific heading when multiple exist, avoiding raw numbers
    const deep = cleanHeadingTitle(raw.headingPath[raw.headingPath.length - 1]);
    if (deep) return deep;
  }
  return inferClinicalSubtopic(raw.fullText);
}

function makeBulletNode(
  raw: HighYieldRawItem,
  note: Note,
  overrides: HighYieldOverrides
): HighYieldBulletNode {
  const edit = overrides.entryEdits[raw.id];
  const hasSnapshotMatch =
    edit?.customText && edit.sourceTextSnapshot && edit.sourceTextSnapshot === raw.fullText;
  const sourceUpdated = Boolean(
    edit?.customText && edit.sourceTextSnapshot && edit.sourceTextSnapshot !== raw.fullText
  );

  const displayText = hasSnapshotMatch ? edit!.customText! : raw.fullText;
  const matchedTerm =
    raw.markedText &&
    raw.markedText.length < displayText.length &&
    displayText.toLowerCase().includes(raw.markedText.toLowerCase())
      ? raw.markedText
      : null;

  return {
    id: raw.id,
    text: displayText,
    rawText: raw.fullText,
    matchedTerm,
    sourceNoteId: note.id,
    sourceNoteTitle: note.title || 'Untitled Note',
    sourceNoteIcon: note.icon || '📝',
    sourceBlockId: raw.blockId,
    charOffset: raw.charOffset,
    markKind: raw.markKind,
    highlightColor: raw.highlightColor,
    textColor: raw.textColor,
    isEdited: Boolean(hasSnapshotMatch),
    sourceUpdated,
    children: [],
  };
}

/**
 * Consolidates flat high-yield bullets within a subtopic into logical main bullets & nested sub-bullets
 * (preserving shared label prefixes, parent list item hierarchy, and numeric/clinical fidelity).
 */
function consolidateSubtopicBullets(
  entries: Array<{ raw: HighYieldRawItem; bullet: HighYieldBulletNode }>
): HighYieldBulletNode[] {
  const result: HighYieldBulletNode[] = [];
  const prefixGroups = new Map<string, HighYieldBulletNode>();
  const parentListGroups = new Map<string, HighYieldBulletNode>();

  for (const { raw, bullet } of entries) {
    // 1. Group items that share an explicit nested parent list item in the source note
    if (raw.listParentText && raw.listParentText !== raw.fullText) {
      const parentKey = raw.listParentText.trim().toLowerCase();
      let parentNode = parentListGroups.get(parentKey);
      if (!parentNode) {
        parentNode = {
          ...bullet,
          id: `${bullet.id}::parent`,
          text: raw.listParentText.trim(),
          matchedTerm: null,
          isEdited: false,
          sourceUpdated: false,
          children: [],
        };
        parentListGroups.set(parentKey, parentNode);
        result.push(parentNode);
      }
      parentNode.children.push(bullet);
      continue;
    }

    // 2. Group items that share a "Prefix: detail" or "Prefix — detail" header
    const colonMatch = /^([^:—–-]{3,42})(?::|\s[—–-]\s)\s+(.+)$/.exec(bullet.text);
    if (colonMatch) {
      const prefixLabel = colonMatch[1].trim();
      const detailText = colonMatch[2].trim();
      const key = prefixLabel.toLowerCase();

      // Check how many entries share this prefix
      const samePrefixCount = entries.filter((other) => {
        const m = /^([^:—–-]{3,42})(?::|\s[—–-]\s)\s+(.+)$/.exec(other.bullet.text);
        return m && m[1].trim().toLowerCase() === key;
      }).length;

      if (samePrefixCount >= 2) {
        let groupNode = prefixGroups.get(key);
        if (!groupNode) {
          groupNode = {
            ...bullet,
            id: `${bullet.id}::group-${key}`,
            text: prefixLabel,
            matchedTerm: null,
            children: [],
          };
          prefixGroups.set(key, groupNode);
          result.push(groupNode);
        }
        groupNode.children.push({ ...bullet, text: detailText });
        continue;
      }
    }

    result.push(bullet);
  }

  return result;
}

export function buildHighYieldHierarchy(
  notes: Note[],
  folders: Folder[],
  cacheByNote: Record<string, HighYieldNoteCache>,
  overrides: HighYieldOverrides
): HighYieldSubjectGroup[] {
  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const noteMap = new Map(notes.map((n) => [n.id, n]));

  type TopicBucket = {
    meta: ReturnType<typeof resolveNoteSubjectAndTopic>;
    subtopics: Map<string, Array<{ raw: HighYieldRawItem; bullet: HighYieldBulletNode }>>;
    sourceNoteIds: Set<string>;
  };

  type SubjectBucket = {
    name: string;
    icon: string;
    color: string;
    topics: Map<string, TopicBucket>;
  };

  const subjectBuckets = new Map<string, SubjectBucket>();

  for (const [noteId, noteCache] of Object.entries(cacheByNote)) {
    const note = noteMap.get(noteId);
    if (!note || note.isTrashed || noteCache.items.length === 0) continue;

    const resolved = resolveNoteSubjectAndTopic(note, folderMap, overrides);
    const subjKey = resolved.subjectName.toLowerCase();

    let sBucket = subjectBuckets.get(subjKey);
    if (!sBucket) {
      sBucket = {
        name: resolved.subjectName,
        icon: resolved.subjectIcon,
        color: resolved.subjectColor,
        topics: new Map(),
      };
      subjectBuckets.set(subjKey, sBucket);
    }

    const topicKey = resolved.topicName.toLowerCase();
    let tBucket = sBucket.topics.get(topicKey);
    if (!tBucket) {
      tBucket = {
        meta: resolved,
        subtopics: new Map(),
        sourceNoteIds: new Set(),
      };
      sBucket.topics.set(topicKey, tBucket);
    }
    tBucket.sourceNoteIds.add(note.id);

    for (const raw of noteCache.items) {
      const edit = overrides.entryEdits[raw.id];
      if (edit?.hidden) continue;

      const subtopicTitle = resolveItemSubtopic(raw, edit?.customSubtopic);
      const bullet = makeBulletNode(raw, note, overrides);
      const list = tBucket.subtopics.get(subtopicTitle) || [];
      list.push({ raw, bullet });
      tBucket.subtopics.set(subtopicTitle, list);
    }
  }

  const subjects: HighYieldSubjectGroup[] = [];

  for (const [, sBucket] of subjectBuckets) {
    const topics: HighYieldTopicGroup[] = [];
    let subjectEntryCount = 0;

    for (const [, tBucket] of sBucket.topics) {
      const subtopics: HighYieldSubtopicGroup[] = [];
      let topicEntryCount = 0;

      for (const [subTitle, entries] of tBucket.subtopics) {
        const bullets = consolidateSubtopicBullets(entries);
        const count = entries.length;
        topicEntryCount += count;
        subtopics.push({
          id: `${sBucket.name}::${tBucket.meta.topicName}::${subTitle}`,
          title: subTitle,
          bullets,
        });
      }

      if (topicEntryCount > 0) {
        subjectEntryCount += topicEntryCount;
        topics.push({
          id: `${sBucket.name}::${tBucket.meta.topicName}`,
          title: tBucket.meta.topicName,
          sourceNoteIds: Array.from(tBucket.sourceNoteIds),
          folderLabel: tBucket.meta.folderLabel,
          isManualTopic: tBucket.meta.isManualTopic,
          entryCount: topicEntryCount,
          subtopics,
        });
      }
    }

    if (subjectEntryCount > 0) {
      topics.sort((a, b) => a.title.localeCompare(b.title));
      subjects.push({
        id: sBucket.name,
        name: sBucket.name,
        icon: sBucket.icon,
        color: sBucket.color,
        entryCount: subjectEntryCount,
        topics,
      });
    }
  }

  subjects.sort((a, b) => a.name.localeCompare(b.name));
  return subjects;
}
