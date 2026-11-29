import { mergeAttributes, Node } from '@tiptap/core';

export const WikiLinkExtension = Node.create({
  name: 'wikiLink',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      noteId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-note-id'),
        renderHTML: (attrs) => (attrs.noteId ? { 'data-note-id': attrs.noteId } : {}),
      },
      label: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-label') || el.textContent?.replace(/^\[\[|\]\]$/g, '') || '',
        renderHTML: (attrs) => ({ 'data-label': attrs.label }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-wiki-link="true"]' }];
  },

  renderHTML({ HTMLAttributes, node }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-wiki-link': 'true',
        class: 'rn-wikilink',
      }),
      `[[${node.attrs.label || 'Note'}]]`,
    ];
  },
});
