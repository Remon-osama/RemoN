import { Extension, mergeAttributes } from '@tiptap/core';
import { TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { Plugin, PluginKey } from '@tiptap/pm/state';

export const BlockFontScaleExtension = Extension.create({
  name: 'blockFontScale',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          blockFontSize: {
            default: null,
            parseHTML: (el: HTMLElement) => {
              const raw = el.getAttribute('data-block-font-size') || el.style.fontSize;
              if (!raw) return null;
              const parsed = parseInt(raw, 10);
              return Number.isNaN(parsed) ? null : parsed;
            },
            renderHTML: (attrs: Record<string, any>) => {
              if (!attrs.blockFontSize) return {};
              const sz = Number(attrs.blockFontSize);
              if (!sz || Number.isNaN(sz)) return {};
              return {
                'data-block-font-size': String(sz),
                style: `font-size: ${sz}px; line-height: var(--rn-line-height, 1.5); margin-top: calc(var(--rn-p-before, 0px) * (${sz} / var(--rn-font-size-num, 15))); margin-bottom: calc(var(--rn-p-after, 8px) * (${sz} / var(--rn-font-size-num, 15))); text-indent: calc(var(--rn-p-indent, 0px) * (${sz} / var(--rn-font-size-num, 15)));`,
              };
            },
          },
        },
      },
    ];
  },
});

function buildCellStyle(attrs: Record<string, any>, existingStyle?: string): string | undefined {
  const parts: string[] = [];
  if (existingStyle && typeof existingStyle === 'string') {
    const cleaned = existingStyle
      .split(';')
      .map((s) => s.trim())
      .filter(
        (s) =>
          s &&
          !/^(background-color|color|vertical-align|padding|border-color|border-width|border-style|border)\s*:/i.test(
            s
          )
      );
    parts.push(...cleaned);
  }
  if (attrs.backgroundColor) {
    parts.push(`background-color: ${attrs.backgroundColor}`);
  }
  if (attrs.textColor) {
    parts.push(`color: ${attrs.textColor}`);
  }
  if (attrs.verticalAlign) {
    parts.push(`vertical-align: ${attrs.verticalAlign}`);
  }
  if (attrs.cellPadding !== null && attrs.cellPadding !== undefined) {
    parts.push(`padding: ${attrs.cellPadding}px`);
  }
  if (attrs.borderStyle === 'none') {
    parts.push('border: none');
  } else {
    if (attrs.borderWidth !== null && attrs.borderWidth !== undefined) {
      parts.push(`border-width: ${attrs.borderWidth}px`);
    }
    if (attrs.borderStyle) {
      parts.push(`border-style: ${attrs.borderStyle}`);
    }
    if (attrs.borderColor) {
      parts.push(`border-color: ${attrs.borderColor}`);
    }
  }
  return parts.length ? `${parts.join('; ')};` : undefined;
}

function sharedCellAttributes(parentAttrs: Record<string, any>) {
  return {
    ...parentAttrs,
    backgroundColor: {
      default: null,
      parseHTML: (el: HTMLElement) => el.style.backgroundColor || null,
      renderHTML: () => ({}),
    },
    textColor: {
      default: null,
      parseHTML: (el: HTMLElement) => el.style.color || null,
      renderHTML: () => ({}),
    },
    verticalAlign: {
      default: null,
      parseHTML: (el: HTMLElement) => el.style.verticalAlign || null,
      renderHTML: () => ({}),
    },
    cellPadding: {
      default: null,
      parseHTML: (el: HTMLElement) => {
        const raw = el.style.padding;
        if (!raw) return null;
        const parsed = parseInt(raw, 10);
        return Number.isNaN(parsed) ? null : parsed;
      },
      renderHTML: () => ({}),
    },
    borderColor: {
      default: null,
      parseHTML: (el: HTMLElement) => el.style.borderColor || null,
      renderHTML: () => ({}),
    },
    borderWidth: {
      default: null,
      parseHTML: (el: HTMLElement) => {
        const raw = el.style.borderWidth;
        if (!raw) return null;
        const parsed = parseInt(raw, 10);
        return Number.isNaN(parsed) ? null : parsed;
      },
      renderHTML: () => ({}),
    },
    borderStyle: {
      default: null,
      parseHTML: (el: HTMLElement) => {
        if (el.style.border === 'none' || el.style.borderStyle === 'none') return 'none';
        return el.style.borderStyle || null;
      },
      renderHTML: () => ({}),
    },
  };
}

export const CustomTableCell = TableCell.extend({
  addAttributes() {
    return sharedCellAttributes(this.parent?.() || {});
  },
  renderHTML({ node, HTMLAttributes }) {
    const style = buildCellStyle(node.attrs, HTMLAttributes.style);
    const merged = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes);
    if (style) merged.style = style;
    else delete merged.style;
    return ['td', merged, 0];
  },
});

export const CustomTableHeader = TableHeader.extend({
  addAttributes() {
    return sharedCellAttributes(this.parent?.() || {});
  },
  renderHTML({ node, HTMLAttributes }) {
    const style = buildCellStyle(node.attrs, HTMLAttributes.style);
    const merged = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes);
    if (style) merged.style = style;
    else delete merged.style;
    return ['th', merged, 0];
  },
});

const rowResizePluginKey = new PluginKey('remonoteRowResize');

export const CustomTableRow = TableRow.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      height: {
        default: null,
        parseHTML: (el: HTMLElement) => {
          const raw = el.style.height;
          if (!raw) return null;
          const parsed = parseInt(raw, 10);
          return Number.isNaN(parsed) ? null : parsed;
        },
        renderHTML: () => ({}),
      },
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const merged = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes);
    if (node.attrs.height) {
      merged.style = `${merged.style ? `${merged.style}; ` : ''}height: ${node.attrs.height}px;`;
    }
    return ['tr', merged, 0];
  },
  addProseMirrorPlugins() {
    let dragging: {
      rowPos: number;
      startY: number;
      startHeight: number;
    } | null = null;

    return [
      new Plugin({
        key: rowResizePluginKey,
        props: {
          handleDOMEvents: {
            mousemove: (view, event) => {
              if (dragging) {
                const dy = event.clientY - dragging.startY;
                const nextH = Math.max(24, Math.min(480, Math.round(dragging.startHeight + dy)));
                const rowNode = view.state.doc.nodeAt(dragging.rowPos);
                if (rowNode && rowNode.type.name === 'tableRow') {
                  const tr = view.state.tr.setNodeMarkup(dragging.rowPos, undefined, {
                    ...rowNode.attrs,
                    height: nextH,
                  });
                  view.dispatch(tr);
                }
                return true;
              }
              const target = event.target as HTMLElement | null;
              const cell = target?.closest('td, th') as HTMLElement | null;
              const trEl = cell?.closest('tr') as HTMLElement | null;
              if (!trEl || !view.editable) {
                if (view.dom.style.cursor === 'ns-resize') view.dom.style.cursor = '';
                return false;
              }
              const rect = trEl.getBoundingClientRect();
              const nearBottom = Math.abs(event.clientY - rect.bottom) <= 4;
              view.dom.style.cursor = nearBottom ? 'ns-resize' : '';
              return false;
            },
            mousedown: (view, event) => {
              if (!view.editable) return false;
              const target = event.target as HTMLElement | null;
              const cell = target?.closest('td, th') as HTMLElement | null;
              const trEl = cell?.closest('tr') as HTMLElement | null;
              if (!trEl) return false;
              const rect = trEl.getBoundingClientRect();
              if (Math.abs(event.clientY - rect.bottom) > 4) return false;

              const pos = view.posAtDOM(trEl, 0);
              const resolved = view.state.doc.resolve(pos);
              let rowPos = -1;
              for (let d = resolved.depth; d >= 0; d--) {
                if (resolved.node(d).type.name === 'tableRow') {
                  rowPos = resolved.before(d);
                  break;
                }
              }
              if (rowPos < 0) return false;

              event.preventDefault();
              dragging = {
                rowPos,
                startY: event.clientY,
                startHeight: rect.height,
              };

              const onWindowUp = () => {
                dragging = null;
                view.dom.style.cursor = '';
                window.removeEventListener('mouseup', onWindowUp);
              };
              window.addEventListener('mouseup', onWindowUp);
              return true;
            },
          },
        },
      }),
    ];
  },
});
