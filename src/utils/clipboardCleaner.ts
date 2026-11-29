/**
 * Utilities for detecting and sanitizing messy HTML pasted from Word, PDFs, and external websites
 * while preserving structural semantics (headings, lists, tables, links, bold/italic/underline).
 */

export function isMessyExternalHTML(html: string): boolean {
  if (!html) return false;
  return (
    /class=["']?Mso/i.test(html) ||
    /mso-[a-z-]+:/i.test(html) ||
    /<meta\b/i.test(html) ||
    /<style\b/i.test(html) ||
    /font-family\s*:/i.test(html) ||
    /background-color\s*:/i.test(html) ||
    /<font\b/i.test(html) ||
    /style=["'][^"']{25,}["']/i.test(html)
  );
}

const ALLOWED_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'P', 'BR', 'HR',
  'UL', 'OL', 'LI',
  'STRONG', 'B', 'EM', 'I', 'U', 'S', 'SUB', 'SUP',
  'A', 'BLOCKQUOTE', 'PRE', 'CODE',
  'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
]);

export function cleanExternalHTML(rawHtml: string): string {
  if (!rawHtml) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const sanitizeNode = (node: Node): Node | DocumentFragment | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    // Drop dangerous or non-content tags completely
    if (['SCRIPT', 'STYLE', 'META', 'LINK', 'XML', 'NOSCRIPT', 'IFRAME', 'OBJECT'].includes(tag)) {
      return null;
    }

    // Unwrap non-semantic wrapper tags (div, span, font, section, article, etc.)
    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      Array.from(el.childNodes).forEach((child) => {
        const cleaned = sanitizeNode(child);
        if (cleaned) frag.appendChild(cleaned);
      });
      // Preserve paragraph separation for generic block wrappers
      if (['DIV', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER'].includes(tag) && frag.textContent?.trim()) {
        const p = document.createElement('p');
        p.appendChild(frag);
        return p;
      }
      return frag;
    }

    const cleanEl = document.createElement(tag.toLowerCase());
    if (tag === 'A') {
      const href = el.getAttribute('href');
      if (href && /^(https?:\/\/|mailto:|#)/i.test(href)) {
        cleanEl.setAttribute('href', href);
        cleanEl.setAttribute('rel', 'noopener noreferrer');
      }
    }
    if (tag === 'TD' || tag === 'TH') {
      const colspan = el.getAttribute('colspan');
      const rowspan = el.getAttribute('rowspan');
      if (colspan) cleanEl.setAttribute('colspan', colspan);
      if (rowspan) cleanEl.setAttribute('rowspan', rowspan);
    }

    Array.from(el.childNodes).forEach((child) => {
      const cleaned = sanitizeNode(child);
      if (cleaned) cleanEl.appendChild(cleaned);
    });

    return cleanEl;
  };

  const container = document.createElement('div');
  Array.from(doc.body.childNodes).forEach((child) => {
    const cleaned = sanitizeNode(child);
    if (cleaned) container.appendChild(cleaned);
  });

  return container.innerHTML;
}
