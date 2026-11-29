import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

const TRACKED_BLOCK_TYPES = new Set([
  'paragraph',
  'heading',
  'listItem',
  'taskItem',
  'blockquote',
  'callout',
]);

let blockCounter = 0;

export function generateBlockId(): string {
  blockCounter = (blockCounter + 1) % 100000;
  return `blk-${Date.now().toString(36)}-${blockCounter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const blockIdPluginKey = new PluginKey('remonoteBlockId');

export const BlockIdExtension = Extension.create({
  name: 'remonoteBlockId',

  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading', 'listItem', 'taskItem', 'blockquote', 'callout'],
        attributes: {
          blockId: {
            default: null,
            parseHTML: (element: HTMLElement) => element.getAttribute('data-block-id') || null,
            renderHTML: (attributes: Record<string, unknown>) =>
              attributes.blockId ? { 'data-block-id': String(attributes.blockId) } : {},
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: blockIdPluginKey,
        appendTransaction(_transactions, _oldState, newState) {
          const seen = new Set<string>();
          let tr: ReturnType<typeof newState.tr.setNodeMarkup> | null = null;

          newState.doc.descendants((node, pos) => {
            if (!TRACKED_BLOCK_TYPES.has(node.type.name)) return;
            const currentId = node.attrs.blockId as string | null | undefined;
            if (!currentId || seen.has(currentId)) {
              const nextId = generateBlockId();
              seen.add(nextId);
              if (!tr) tr = newState.tr;
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, blockId: nextId });
            } else {
              seen.add(currentId);
            }
          });

          return tr;
        },
      }),
    ];
  },
});

/**
 * Deterministically ensures every tracked block inside a TipTap JSON document
 * has a stable unique `attrs.blockId` without needing a live ProseMirror view.
 */
export function ensureContentBlockIds(
  contentJSON: Record<string, unknown>,
  noteId: string
): { contentJSON: Record<string, unknown>; changed: boolean } {
  const seen = new Set<string>();
  let changed = false;
  let seq = 0;

  function walk(node: Record<string, unknown>): Record<string, unknown> {
    const type = typeof node.type === 'string' ? node.type : '';
    let nextNode = node;

    if (TRACKED_BLOCK_TYPES.has(type)) {
      const attrs = (node.attrs && typeof node.attrs === 'object' ? node.attrs : {}) as Record<
        string,
        unknown
      >;
      const existing = typeof attrs.blockId === 'string' && attrs.blockId ? attrs.blockId : null;
      if (!existing || seen.has(existing)) {
        seq += 1;
        const assigned = existing
          ? generateBlockId()
          : `blk-${noteId.replace(/[^a-zA-Z0-9]/g, '').slice(-6)}-${seq}`;
        seen.add(assigned);
        changed = true;
        nextNode = {
          ...nextNode,
          attrs: { ...attrs, blockId: assigned },
        };
      } else {
        seen.add(existing);
      }
    }

    if (Array.isArray(nextNode.content)) {
      let childChanged = false;
      const mapped = (nextNode.content as Record<string, unknown>[]).map((child) => {
        const res = walk(child);
        if (res !== child) childChanged = true;
        return res;
      });
      if (childChanged) {
        nextNode = { ...nextNode, content: mapped };
      }
    }

    return nextNode;
  }

  const updated = walk(contentJSON);
  return { contentJSON: updated, changed };
}
