import katex from 'katex';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLatexSafe(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return `<code>${escapeHtml(latex)}</code>`;
  }
}

function formatInlineMarkdown(text: string, forTipTap = false): string {
  const mathTokens: string[] = [];
  // Extract inline $...$ without disturbing currency like $100
  let s = text.replace(/(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (_m, expr: string) => {
    const idx = mathTokens.length;
    if (forTipTap) {
      mathTokens.push(`<code>${escapeHtml(expr)}</code>`);
    } else {
      mathTokens.push(renderLatexSafe(expr, false));
    }
    return `@@RN_INLINE_MATH_${idx}@@`;
  });

  // Extract inline code `...`
  const codeTokens: string[] = [];
  s = s.replace(/`([^`\n]+)`/g, (_m, code: string) => {
    const idx = codeTokens.length;
    codeTokens.push(
      forTipTap
        ? `<code>${escapeHtml(code)}</code>`
        : `<code class="px-1 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800 text-[0.9em] font-mono">${escapeHtml(code)}</code>`
    );
    return `@@RN_CODE_${idx}@@`;
  });

  // Escape HTML before replacing markdown formatting
  s = escapeHtml(s);

  // Links [label](https://...)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label: string, url: string) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Bold + italic, bold, italic, strike
  s = s.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__(.+?)__/g, '<strong>$1</strong>');
  s = s.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>');
  s = s.replace(/~~(.+?)~~/g, '<s>$1</s>');

  s = s.replace(/@@RN_CODE_(\d+)@@/g, (_m, i) => codeTokens[Number(i)] || '');
  s = s.replace(/@@RN_INLINE_MATH_(\d+)@@/g, (_m, i) => mathTokens[Number(i)] || '');

  return s;
}

function parseTableBlock(lines: string[], startIndex: number): { html: string; nextIndex: number } | null {
  if (startIndex + 1 >= lines.length) return null;
  const headerLine = lines[startIndex].trim();
  const sepLine = lines[startIndex + 1].trim();

  if (!headerLine.includes('|') || !/^\|?[\s:-]+\|[\s|:-]*$/.test(sepLine)) {
    return null;
  }

  const splitCells = (line: string) => {
    let trimmed = line.trim();
    if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
    if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
    return trimmed.split('|').map((c) => c.trim());
  };

  const headers = splitCells(headerLine);
  const bodyRows: string[][] = [];
  let idx = startIndex + 2;
  while (idx < lines.length && lines[idx].trim().includes('|') && !lines[idx].trim().startsWith('```')) {
    bodyRows.push(splitCells(lines[idx]));
    idx += 1;
  }

  const ths = headers.map((h) => `<th><p>${formatInlineMarkdown(h)}</p></th>`).join('');
  const trs = bodyRows
    .map(
      (row) =>
        `<tr>${headers
          .map((_, colIdx) => `<td><p>${formatInlineMarkdown(row[colIdx] || '')}</p></td>`)
          .join('')}</tr>`
    )
    .join('');

  return {
    html: `<table><tbody><tr>${ths}</tr>${trs}</tbody></table>`,
    nextIndex: idx,
  };
}

interface ListFrame {
  type: 'ul' | 'ol';
  indent: number;
  items: string[];
}

function renderListLines(
  lines: string[],
  startIndex: number,
  forTipTap: boolean
): { html: string; nextIndex: number } {
  const listItemRe = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;
  interface ParsedItem {
    indent: number;
    type: 'ul' | 'ol';
    text: string;
  }

  const items: ParsedItem[] = [];
  let i = startIndex;
  while (i < lines.length) {
    const line = lines[i];
    const m = listItemRe.exec(line);
    if (!m) break;
    const indent = m[1].replace(/\t/g, '  ').length;
    const type: 'ul' | 'ol' = /\d+\./.test(m[2]) ? 'ol' : 'ul';
    items.push({ indent, type, text: m[3] });
    i += 1;
  }

  if (items.length === 0) return { html: '', nextIndex: startIndex };

  const buildTree = (start: number, baseIndent: number, tag: 'ul' | 'ol'): { html: string; next: number } => {
    let html = `<${tag}>`;
    let idx = start;
    while (idx < items.length) {
      const cur = items[idx];
      if (cur.indent < baseIndent) break;
      if (cur.indent > baseIndent) {
        // Nested without direct parent adjustment
        const sub = buildTree(idx, cur.indent, cur.type);
        html += `<li><p></p>${sub.html}</li>`;
        idx = sub.next;
        continue;
      }
      if (cur.type !== tag) break;

      let liInner = `<p>${formatInlineMarkdown(cur.text, forTipTap)}</p>`;
      idx += 1;
      while (idx < items.length && items[idx].indent > baseIndent) {
        const sub = buildTree(idx, items[idx].indent, items[idx].type);
        liInner += sub.html;
        idx = sub.next;
      }
      html += `<li>${liInner}</li>`;
    }
    html += `</${tag}>`;
    return { html, next: idx };
  };

  let combinedHtml = '';
  let cursor = 0;
  while (cursor < items.length) {
    const res = buildTree(cursor, items[cursor].indent, items[cursor].type);
    combinedHtml += res.html;
    cursor = res.next;
  }

  return { html: combinedHtml, nextIndex: i };
}

/**
 * Renders Markdown + KaTeX + medical tables cleanly for AI Assistant chat messages.
 */
export function renderChatMarkdownToHtml(markdown: string): string {
  return convertMarkdownInternal(markdown, false);
}

/**
 * Converts AI Markdown responses into clean Notion-like TipTap HTML preserving
 * headings, nested lists, tables, callout quotes, bold/italic, links, and mathBlocks.
 */
export function markdownToTipTapHtml(markdown: string, sectionHeading?: string): string {
  const prefixed = sectionHeading?.trim()
    ? `## ${sectionHeading.trim()}\n\n${markdown.trim()}`
    : markdown.trim();
  return convertMarkdownInternal(prefixed, true);
}

function convertMarkdownInternal(markdown: string, forTipTap: boolean): string {
  const normalized = (markdown || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block ```...```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const codeHtml = escapeHtml(codeLines.join('\n'));
      out.push(`<pre><code${lang ? ` class="language-${escapeHtml(lang)}"` : ''}>${codeHtml}</code></pre>`);
      continue;
    }

    // Display math block $$...$$
    if (trimmed.startsWith('$$')) {
      let expr = '';
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        expr = trimmed.slice(2, -2).trim();
        i += 1;
      } else {
        const mathLines: string[] = [];
        const restFirst = trimmed.slice(2).trim();
        if (restFirst) mathLines.push(restFirst);
        i += 1;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          mathLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) {
          const endRest = lines[i].trim().slice(0, -2).trim();
          if (endRest) mathLines.push(endRest);
          i += 1;
        }
        expr = mathLines.join('\n').trim();
      }
      if (forTipTap) {
        out.push(`<div data-type="math-block" data-latex="${escapeHtml(expr)}"></div>`);
      } else {
        out.push(`<div class="my-2 overflow-x-auto">${renderLatexSafe(expr, true)}</div>`);
      }
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push('<hr />');
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.min(6, headingMatch[1].length);
      out.push(`<h${level}>${formatInlineMarkdown(headingMatch[2], forTipTap)}</h${level}>`);
      i += 1;
      continue;
    }

    // Markdown table
    const tableRes = parseTableBlock(lines, i);
    if (tableRes) {
      out.push(tableRes.html);
      i = tableRes.nextIndex;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      out.push(`<blockquote><p>${formatInlineMarkdown(quoteLines.join(' '), forTipTap)}</p></blockquote>`);
      continue;
    }

    // Bullet / Numbered lists (with nesting)
    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const listRes = renderListLines(lines, i, forTipTap);
      if (listRes.html) {
        out.push(listRes.html);
        i = listRes.nextIndex;
        continue;
      }
    }

    // Paragraph (gather contiguous non-special lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const nxt = lines[i];
      const nxtTrim = nxt.trim();
      if (
        !nxtTrim ||
        nxtTrim.startsWith('#') ||
        nxtTrim.startsWith('```') ||
        nxtTrim.startsWith('$$') ||
        nxtTrim.startsWith('>') ||
        /^\s*([-*+]|\d+\.)\s+/.test(nxt) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nxtTrim) ||
        (nxtTrim.includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|/.test(lines[i + 1].trim()))
      ) {
        break;
      }
      paraLines.push(nxtTrim);
      i += 1;
    }
    out.push(`<p>${formatInlineMarkdown(paraLines.join(' '), forTipTap)}</p>`);
  }

  // Dummy reference to ListFrame interface is not needed; return clean HTML
  return out.join('');
}

export type { ListFrame };
