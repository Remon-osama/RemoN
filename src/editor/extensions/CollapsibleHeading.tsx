import Heading from '@tiptap/extension-heading';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import React from 'react';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    collapsibleHeading: {
      expandAllHeadings: () => ReturnType;
      collapseAllHeadings: () => ReturnType;
      toggleCurrentHeadingCollapse: () => ReturnType;
    };
  }
}

const HeadingNodeView: React.FC<NodeViewProps> = ({ node, updateAttributes }) => {
  const level = (node.attrs.level as number) || 1;
  const collapsed = Boolean(node.attrs.collapsed);
  const Tag = (`h${Math.min(6, Math.max(1, level))}` as unknown) as React.ElementType;

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    updateAttributes({ collapsed: !collapsed });
  };

  return (
    <NodeViewWrapper as={Tag} className="group relative" data-heading-id={node.attrs.id}>
      <button
        type="button"
        contentEditable={false}
        onClick={handleToggle}
        onMouseDown={(e) => e.preventDefault()}
        data-collapsed={collapsed ? 'true' : 'false'}
        title={collapsed ? 'Expand section' : 'Collapse section'}
        aria-label={collapsed ? 'Expand section' : 'Collapse section'}
        className="rn-heading-toggle-btn"
      >
        {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>
      <NodeViewContent className="inline outline-none" />
      {collapsed && (
        <span
          contentEditable={false}
          onClick={handleToggle}
          className="ml-2 inline-block text-xs font-normal text-neutral-400 dark:text-neutral-500 cursor-pointer select-none"
        >
          ···
        </span>
      )}
    </NodeViewWrapper>
  );
};

const collapsePluginKey = new PluginKey('collapsibleHeadingHide');

export const CollapsibleHeading = Heading.extend({
  addOptions() {
    return {
      HTMLAttributes: {},
      ...this.parent?.(),
      levels: [1, 2, 3, 4, 5, 6],
    };
  },

  addAttributes() {
    return {
      ...this.parent?.(),
      collapsed: {
        default: false,
        parseHTML: (element) => element.getAttribute('data-collapsed') === 'true',
        renderHTML: (attributes) => (attributes.collapsed ? { 'data-collapsed': 'true' } : {}),
      },
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-heading-id') || null,
        renderHTML: (attributes) => (attributes.id ? { 'data-heading-id': attributes.id } : {}),
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(HeadingNodeView);
  },

  addCommands() {
    return {
      ...this.parent?.(),
      expandAllHeadings:
        () =>
        ({ tr, state, dispatch }) => {
          state.doc.forEach((node, pos) => {
            if (node.type.name === 'heading' && node.attrs.collapsed) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, collapsed: false });
            }
          });
          if (dispatch) dispatch(tr);
          return true;
        },
      collapseAllHeadings:
        () =>
        ({ tr, state, dispatch }) => {
          state.doc.forEach((node, pos) => {
            if (node.type.name === 'heading' && !node.attrs.collapsed) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, collapsed: true });
            }
          });
          if (dispatch) dispatch(tr);
          return true;
        },
      toggleCurrentHeadingCollapse:
        () =>
        ({ tr, state, dispatch }) => {
          const { $from } = state.selection;
          for (let d = $from.depth; d >= 0; d--) {
            const node = $from.node(d);
            if (node.type.name === 'heading') {
              const pos = $from.before(d);
              tr.setNodeMarkup(pos, undefined, {
                ...node.attrs,
                collapsed: !node.attrs.collapsed,
              });
              if (dispatch) dispatch(tr);
              return true;
            }
          }
          return false;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      ...this.parent?.(),
      'Mod-Alt-c': () => this.editor.commands.toggleCurrentHeadingCollapse(),
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: collapsePluginKey,
        props: {
          decorations(state) {
            const decorations: Decoration[] = [];
            let activeCollapsedLevel: number | null = null;

            state.doc.forEach((node, pos) => {
              if (node.type.name === 'heading') {
                const level = (node.attrs.level as number) || 1;
                if (activeCollapsedLevel !== null && level > activeCollapsedLevel) {
                  // Nested subheading inside a collapsed parent heading -> hide it
                  decorations.push(
                    Decoration.node(pos, pos + node.nodeSize, {
                      class: 'rn-collapsed-node',
                    })
                  );
                  return;
                }
                // New heading at same or higher level ends prior collapsed block
                activeCollapsedLevel = node.attrs.collapsed ? level : null;
              } else if (activeCollapsedLevel !== null) {
                decorations.push(
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: 'rn-collapsed-node',
                  })
                );
              }
            });

            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
