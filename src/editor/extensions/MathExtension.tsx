import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import katex from 'katex';
import { Check, Pencil, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

const MathBlockView: React.FC<NodeViewProps> = ({ node, updateAttributes, deleteNode }) => {
  const latex = (node.attrs.latex as string) || 'CO = HR \\times SV';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(latex);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(latex);
  }, [latex]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  let renderedHtml = '';
  let renderError = false;
  try {
    renderedHtml = katex.renderToString(draft || latex, {
      displayMode: true,
      throwOnError: false,
    });
  } catch {
    renderError = true;
  }

  const commit = () => {
    updateAttributes({ latex: draft.trim() || 'CO = HR \\times SV' });
    setEditing(false);
  };

  return (
    <NodeViewWrapper className="my-3 rounded-lg border border-neutral-200 dark:border-neutral-700/80 bg-neutral-50/70 dark:bg-neutral-800/40 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div
          onClick={() => setEditing(true)}
          className="flex-1 overflow-x-auto py-1 cursor-pointer text-center"
          title="Click to edit LaTeX equation"
        >
          {renderError ? (
            <span className="text-xs font-mono text-red-500">{draft}</span>
          ) : (
            <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />
          )}
        </div>
        <div contentEditable={false} className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="p-1.5 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-neutral-700/60"
            title="Edit LaTeX"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={deleteNode}
            className="p-1.5 rounded text-neutral-500 hover:text-red-500 hover:bg-neutral-200/60 dark:hover:bg-neutral-700/60"
            title="Remove equation"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {editing && (
        <div contentEditable={false} className="mt-2 pt-2 border-t border-neutral-200 dark:border-neutral-700 flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                setDraft(latex);
                setEditing(false);
              }
            }}
            placeholder="Enter LaTeX e.g. MAP = CO \\times SVR"
            className="flex-1 font-mono text-xs px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 outline-none focus:ring-2 focus:ring-blue-500/30"
          />
          <button
            type="button"
            onClick={commit}
            className="px-2.5 py-1.5 rounded bg-blue-600 text-white text-xs font-medium flex items-center gap-1 hover:bg-blue-700"
          >
            <Check className="w-3.5 h-3.5" /> Done
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
};

export const MathBlockExtension = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      latex: { default: 'CO = HR \\times SV' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="math-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'math-block' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathBlockView);
  },
});
