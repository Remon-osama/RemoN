import type { Editor } from '@tiptap/react';
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table as DocxTable,
  TableCell as DocxTableCell,
  TableRow as DocxTableRow,
  TextRun,
  WidthType,
} from 'docx';
import mammoth from 'mammoth';
import type { AppLanguage } from '../i18n/translations';
import type { Flashcard, Note, PdfExportOptions } from '../types/remonote';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFilename(title: string): string {
  return (title || 'remonote')
    .replace(/[^a-z0-9\-_ ]+/gi, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 64) || 'remonote';
}

export function exportNoteToTXT(note: Note, editor: Editor | null) {
  const text = editor ? editor.getText({ blockSeparator: '\n\n' }) : note.contentText;
  const full = `${note.title}\n${note.subtitle ? note.subtitle + '\n' : ''}${'='.repeat(40)}\n\n${text}`;
  downloadBlob(new Blob([full], { type: 'text/plain;charset=utf-8' }), `${sanitizeFilename(note.title)}.txt`);
}

function jsonNodeToMarkdown(node: any): string {
  if (!node) return '';
  if (node.type === 'text') {
    let txt = node.text || '';
    const marks = node.marks || [];
    for (const m of marks) {
      if (m.type === 'bold') txt = `**${txt}**`;
      else if (m.type === 'italic') txt = `*${txt}*`;
      else if (m.type === 'strike') txt = `~~${txt}~~`;
      else if (m.type === 'code') txt = `\`${txt}\``;
      else if (m.type === 'link') txt = `[${txt}](${m.attrs?.href || ''})`;
    }
    return txt;
  }
  const children = (node.content || []).map(jsonNodeToMarkdown).join('');
  switch (node.type) {
    case 'doc':
      return (node.content || []).map(jsonNodeToMarkdown).join('\n\n');
    case 'heading': {
      const hashes = '#'.repeat(node.attrs?.level || 1);
      return `${hashes} ${children}`;
    }
    case 'paragraph':
      return children;
    case 'bulletList':
      return (node.content || [])
        .map((li: any) => `- ${jsonNodeToMarkdown(li).replace(/\n+/g, ' ')}`)
        .join('\n');
    case 'orderedList':
      return (node.content || [])
        .map((li: any, i: number) => `${i + 1}. ${jsonNodeToMarkdown(li).replace(/\n+/g, ' ')}`)
        .join('\n');
    case 'taskList':
      return (node.content || [])
        .map((li: any) => `- [${li.attrs?.checked ? 'x' : ' '}] ${jsonNodeToMarkdown(li).replace(/\n+/g, ' ')}`)
        .join('\n');
    case 'listItem':
    case 'taskItem':
      return children;
    case 'blockquote':
      return children
        .split('\n')
        .map((l: string) => `> ${l}`)
        .join('\n');
    case 'callout':
      return `> **${node.attrs?.title || 'Note'}**: ${children}`;
    case 'mathBlock':
      return `$$\n${node.attrs?.latex || ''}\n$$`;
    case 'wikiLink':
      return `[[${node.attrs?.label || ''}]]`;
    case 'codeBlock':
      return `\`\`\`\n${children}\n\`\`\``;
    case 'horizontalRule':
      return '---';
    case 'table': {
      const rows = node.content || [];
      return rows
        .map((r: any, rIdx: number) => {
          const cells = (r.content || []).map((c: any) =>
            jsonNodeToMarkdown(c).replace(/\n+/g, ' ')
          );
          const line = `| ${cells.join(' | ')} |`;
          if (rIdx === 0) {
            return `${line}\n| ${cells.map(() => '---').join(' | ')} |`;
          }
          return line;
        })
        .join('\n');
    }
    default:
      return children;
  }
}

export function exportNoteToMarkdown(note: Note) {
  const mdBody = jsonNodeToMarkdown(note.contentJSON);
  const full = `# ${note.title}\n${note.subtitle ? `_${note.subtitle}_\n` : ''}\n${mdBody}`;
  downloadBlob(new Blob([full], { type: 'text/markdown;charset=utf-8' }), `${sanitizeFilename(note.title)}.md`);
}

export function exportNoteToHTML(
  note: Note,
  editor: Editor | null,
  language: AppLanguage = 'en'
) {
  const html = editor ? editor.getHTML() : `<p>${note.contentText}</p>`;
  const imagesHtml = (note.floatingImages || [])
    .map(
      (img) =>
        `<figure style="margin: 16px 0;"><img src="${img.src}" alt="${img.caption}" style="max-width: ${img.width}px; border-radius: 8px;" />${
          img.caption ? `<figcaption style="font-size: 12px; color: #555;">${img.caption}</figcaption>` : ''
        }</figure>`
    )
    .join('');

  const textBoxesHtml = (note.floatingTextBoxes || [])
    .filter((b) => b.text.trim())
    .map(
      (b) =>
        `<div style="margin: 10px 0; padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 8px; background: ${
          b.bgColor === 'transparent' ? '#fafafa' : b.bgColor
        }; font-size: ${b.fontSize}px; color: ${
          b.textColor === 'inherit' ? '#17191E' : b.textColor
        }; white-space: pre-wrap;">${b.text.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`
    )
    .join('');

  const cols = note.pageLayout?.columns || 1;
  const colGap = note.pageLayout?.columnGap || 24;
  const fullDoc = `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="UTF-8" />
<title>${note.title}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: ${note.pageLayout?.orientation === 'landscape' ? '1080px' : '860px'}; margin: 40px auto; padding: 0 24px; line-height: ${note.spacing.lineHeight}; color: #17191E; }
  p { margin-top: ${note.spacing.spaceBefore}px; margin-bottom: ${note.spacing.spaceAfter}px; }
  table { border-collapse: collapse; width: 100%; margin: 14px 0; }
  td, th { border: 1px solid #d1d5db; padding: 6px 10px; text-align: left; }
  th { background: #f3f4f6; }
  .rn-body-cols { ${cols > 1 ? `column-count: ${cols}; column-gap: ${colGap}px;` : ''} }
  .rn-column-break { break-before: column; page-break-before: always; }
</style>
</head>
<body>
  <h1>${note.title}</h1>
  ${note.subtitle ? `<p style="color:#5B6170">${note.subtitle}</p>` : ''}
  <div class="rn-body-cols">${html}</div>
  ${textBoxesHtml}
  ${imagesHtml}
</body>
</html>`;
  downloadBlob(new Blob([fullDoc], { type: 'text/html;charset=utf-8' }), `${sanitizeFilename(note.title)}.html`);
}

function extractTextRuns(content: any[] = []): TextRun[] {
  const runs: TextRun[] = [];
  for (const child of content) {
    if (child.type === 'text') {
      const marks = child.marks || [];
      let bold = false;
      let italics = false;
      let strike = false;
      let underline: Record<string, never> | undefined;
      let color: string | undefined;
      let shading: { fill: string } | undefined;

      for (const m of marks) {
        if (m.type === 'bold') bold = true;
        if (m.type === 'italic') italics = true;
        if (m.type === 'strike') strike = true;
        if (m.type === 'underline') underline = {};
        if (m.type === 'textStyle' && m.attrs?.color && m.attrs.color !== 'inherit') {
          color = String(m.attrs.color).replace('#', '');
        }
        if (m.type === 'highlight' && m.attrs?.color) {
          shading = { fill: String(m.attrs.color).replace('#', '') };
        }
      }

      runs.push(
        new TextRun({
          text: child.text || '',
          bold,
          italics,
          strike,
          underline,
          color,
          shading,
        })
      );
    }
  }
  return runs.length ? runs : [new TextRun('')];
}

export async function exportNoteToDOCX(note: Note) {
  const docChildren: Array<Paragraph | DocxTable> = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      children: [new TextRun({ text: note.title, bold: true })],
    }),
  ];

  if (note.subtitle) {
    docChildren.push(
      new Paragraph({
        children: [new TextRun({ text: note.subtitle, italics: true, color: '5B6170' })],
      })
    );
  }

  const blocks: any[] = (note.contentJSON as any)?.content || [];
  const headingMap: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
    1: HeadingLevel.HEADING_1,
    2: HeadingLevel.HEADING_2,
    3: HeadingLevel.HEADING_3,
    4: HeadingLevel.HEADING_4,
    5: HeadingLevel.HEADING_5,
    6: HeadingLevel.HEADING_6,
  };

  for (const b of blocks) {
    if (b.type === 'heading') {
      const lvl = b.attrs?.level || 1;
      docChildren.push(
        new Paragraph({
          heading: headingMap[lvl] || HeadingLevel.HEADING_2,
          children: extractTextRuns(b.content),
        })
      );
    } else if (b.type === 'paragraph') {
      docChildren.push(
        new Paragraph({
          spacing: {
            before: note.spacing.spaceBefore * 20,
            after: note.spacing.spaceAfter * 20,
            line: Math.round(note.spacing.lineHeight * 240),
          },
          children: extractTextRuns(b.content),
        })
      );
    } else if (b.type === 'bulletList' || b.type === 'orderedList' || b.type === 'taskList') {
      for (const li of b.content || []) {
        const firstP = li.content?.[0];
        const prefix = b.type === 'taskList' ? (li.attrs?.checked ? '[x] ' : '[ ] ') : '• ';
        docChildren.push(
          new Paragraph({
            children: [new TextRun(prefix), ...extractTextRuns(firstP?.content)],
          })
        );
      }
    } else if (b.type === 'mathBlock') {
      docChildren.push(
        new Paragraph({
          children: [new TextRun({ text: b.attrs?.latex || '', font: 'Courier New' })],
        })
      );
    } else if (b.type === 'callout') {
      docChildren.push(
        new Paragraph({
          children: [new TextRun({ text: `[${b.attrs?.title || 'Callout'}] `, bold: true })],
        })
      );
      for (const inner of b.content || []) {
        docChildren.push(new Paragraph({ children: extractTextRuns(inner.content) }));
      }
    } else if (b.type === 'table') {
      const rows = (b.content || []).map(
        (r: any) =>
          new DocxTableRow({
            children: (r.content || []).map((c: any) => {
              const firstP = c.content?.[0];
              const bgHex = c.attrs?.backgroundColor
                ? String(c.attrs.backgroundColor).replace('#', '')
                : undefined;
              return new DocxTableCell({
                width: { size: 3000, type: WidthType.DXA },
                shading: bgHex && /^[0-9A-Fa-f]{6}$/.test(bgHex) ? { fill: bgHex } : undefined,
                children: [new Paragraph({ children: extractTextRuns(firstP?.content) })],
              });
            }),
          })
      );
      docChildren.push(new DocxTable({ rows }));
    } else if (b.type === 'columnSection') {
      for (const pane of b.content || []) {
        for (const inner of pane.content || []) {
          if (inner.type === 'paragraph' || inner.type === 'heading') {
            docChildren.push(new Paragraph({ children: extractTextRuns(inner.content) }));
          }
        }
      }
    }
  }

  const doc = new Document({
    sections: [{ children: docChildren }],
  });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${sanitizeFilename(note.title)}.docx`);
}

const PDF_LABELS: Record<AppLanguage, { brand: string; copy: string; locale: string }> = {
  en: { brand: 'RemoNOTE Medical Notebook', copy: 'Printable Study Copy', locale: 'en-US' },
  es: { brand: 'Cuaderno Médico RemoNOTE', copy: 'Copia de Revisión e Impresión', locale: 'es-ES' },
  pt: { brand: 'Caderno Médico RemoNOTE', copy: 'Cópia de Estudo e Impressão', locale: 'pt-BR' },
  fr: { brand: 'Carnet Médical RemoNOTE', copy: 'Copie d’Étude et d’Impression', locale: 'fr-FR' },
};

export function exportNoteToPDF(
  note: Note,
  editor: Editor | null,
  pdfOptions: PdfExportOptions,
  language: AppLanguage = 'en'
) {
  const html = editor ? editor.getHTML() : `<p>${note.contentText}</p>`;
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) {
    window.print();
    return;
  }

  const labels = PDF_LABELS[language] || PDF_LABELS.en;

  const imagesHtml = (note.floatingImages || [])
    .map(
      (img) =>
        `<div style="position:relative; margin:12px 0;"><img src="${img.src}" style="width:${img.width}px; max-width:100%; border-radius:8px;" />${
          img.caption ? `<div style="font-size:11px; color:#555;">${img.caption}</div>` : ''
        }</div>`
    )
    .join('');

  const textBoxesHtml = (note.floatingTextBoxes || [])
    .filter((b) => b.text.trim())
    .map(
      (b) =>
        `<div style="margin:10px 0; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; background:${
          b.bgColor === 'transparent' ? '#ffffff' : b.bgColor
        }; font-size:${b.fontSize}px; color:${
          b.textColor === 'inherit' ? '#111827' : b.textColor
        }; white-space:pre-wrap;">${b.text.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`
    )
    .join('');

  const effectiveOrientation = note.pageLayout?.orientation || pdfOptions.orientation;
  const cols = note.pageLayout?.columns || 1;
  const colGap = note.pageLayout?.columnGap || 24;

  win.document.write(`<!doctype html>
<html lang="${language}">
<head>
  <title>${note.title}</title>
  <style>
    @page {
      size: ${pdfOptions.pageSize} ${effectiveOrientation};
      margin: ${pdfOptions.marginMm}mm;
    }
    body {
      font-family: ${note.fontFamily};
      font-size: ${note.fontSize}px;
      line-height: ${note.spacing.lineHeight};
      color: #111827;
    }
    p { margin-top: ${note.spacing.spaceBefore}px; margin-bottom: ${note.spacing.spaceAfter}px; }
    table { border-collapse: collapse; width: 100%; margin: 12px 0; break-inside: avoid; }
    td, th { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; }
    .rn-pdf-cols { ${cols > 1 ? `column-count: ${cols}; column-gap: ${colGap}px;` : ''} }
    .rn-column-break { break-before: column; page-break-before: always; }
    .header-meta { font-size: 11px; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 16px; display: flex; justify-content: space-between; }
    .footer-meta { font-size: 10px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 6px; margin-top: 24px; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  ${
    pdfOptions.includeHeader
      ? `<div class="header-meta"><span>${labels.brand}</span><span>${new Date().toLocaleDateString(labels.locale)}</span></div>`
      : ''
  }
  <h1 style="margin-bottom:4px;">${note.title}</h1>
  ${note.subtitle ? `<p style="color:#475569; margin-top:0;">${note.subtitle}</p>` : ''}
  <div class="rn-pdf-cols">${html}</div>
  ${textBoxesHtml}
  ${imagesHtml}
  ${
    pdfOptions.includeFooter
      ? `<div class="footer-meta"><span>${note.title}</span><span>${pdfOptions.includePageNumbers ? labels.copy : ''}</span></div>`
      : ''
  }
</body>
</html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}

export async function parseImportedFile(file: File): Promise<{
  title: string;
  html?: string;
  text?: string;
}> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const baseTitle = file.name.replace(/\.[^.]+$/, '');

  if (ext === 'docx') {
    const buffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
    return { title: baseTitle, html: result.value };
  }

  const raw = await file.text();
  if (ext === 'html' || ext === 'htm') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(raw, 'text/html');
    const title = doc.querySelector('h1')?.textContent?.trim() || doc.title || baseTitle;
    return { title, html: doc.body.innerHTML };
  }

  if (ext === 'md' || ext === 'markdown') {
    const lines = raw.split(/\r?\n/);
    const htmlLines = lines.map((line) => {
      if (line.startsWith('### ')) return `<h3>${line.slice(4)}</h3>`;
      if (line.startsWith('## ')) return `<h2>${line.slice(3)}</h2>`;
      if (line.startsWith('# ')) return `<h1>${line.slice(2)}</h1>`;
      if (line.startsWith('- ') || line.startsWith('* ')) return `<li>${line.slice(2)}</li>`;
      if (line.trim() === '---') return `<hr />`;
      if (!line.trim()) return '<p></p>';
      return `<p>${line
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')}</p>`;
    });
    return { title: baseTitle, html: htmlLines.join('') };
  }

  return {
    title: baseTitle,
    html: raw
      .split(/\r?\n/)
      .map((l) => `<p>${l.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
      .join(''),
  };
}

export function exportFlashcardsToAnkiCSV(cards: Flashcard[]) {
  const escape = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
  const rows = cards.map((c) => `${escape(c.front)},${escape(c.back)},${escape(c.tags.join(' '))}`);
  const csv = rows.join('\n');
  downloadBlob(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    `RemoNOTE_Anki_Flashcards_${new Date().toISOString().slice(0, 10)}.csv`
  );
}
