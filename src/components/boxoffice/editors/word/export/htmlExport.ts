// =====================================================================
// BoxOffice Word Editor — HTML Export
// =====================================================================

import type { LayoutConfig } from '../presets/journalFormats';
import type { LiteratureNote } from '@/types';
import { formatInTextCitation } from '../citation/formatCitation';

/** Academic pre-scan shared by the HTML walker (captions, footnotes, headings). */
interface AcademicCtx {
  captionMap: Map<string, { kind: string; num: number; text: string }>;
  headings: { level: number; text: string }[];
  footnotes: string[];
  fnCounter: { n: number };
}

function prepareAcademic(editorJson: any): AcademicCtx {
  const captionMap = new Map<string, { kind: string; num: number; text: string }>();
  const headings: { level: number; text: string }[] = [];
  const footnotes: string[] = [];
  const counters: Record<string, number> = {};
  const walk = (nodes: any[]) => {
    for (const n of nodes || []) {
      if (n.type === 'caption') {
        const kind = n.attrs?.kind || 'figure';
        counters[kind] = (counters[kind] || 0) + 1;
        if (n.attrs?.uid) captionMap.set(n.attrs.uid, { kind, num: counters[kind], text: n.attrs?.text || '' });
      } else if (n.type === 'footnote') {
        footnotes.push(n.attrs?.text || '');
      } else if (n.type === 'heading') {
        headings.push({ level: n.attrs?.level || 1, text: (n.content || []).map((c: any) => c.text || '').join('') });
      }
      if (n.content) walk(n.content);
    }
  };
  walk(editorJson?.content || []);
  return { captionMap, headings, footnotes, fnCounter: { n: 0 } };
}

const captionLabel = (kind: string, num: number) => `${kind === 'table' ? 'Table' : 'Figure'} ${num}`;

function pageSizeCss(pageSize: string, orientation: string): string {
  let width = '210mm';
  let height = '297mm';
  if (pageSize === 'letter') { width = '215.9mm'; height = '279.4mm'; }
  if (pageSize === 'legal') { width = '215.9mm'; height = '355.6mm'; }
  if (orientation === 'landscape') {
    const tmp = width; width = height; height = tmp;
  }
  return `width:${width};min-height:${height}`;
}

function marginCss(cfg: LayoutConfig): string {
  const inch = 1440;
  const toMm = (twips: number) => `${(twips / inch) * 25.4}mm`;
  return `padding:${toMm(cfg.marginTop)} ${toMm(cfg.marginRight)} ${toMm(cfg.marginBottom)} ${toMm(cfg.marginLeft)}`;
}

export function exportHtml(
  title: string,
  editorJson: any,
  layoutConfig?: LayoutConfig,
  literature: LiteratureNote[] = []
): string {
  const cfg: LayoutConfig = layoutConfig || {
    pageSize: 'a4', orientation: 'portrait', columns: 1,
    marginTop: 1440, marginBottom: 1440, marginLeft: 1440, marginRight: 1440,
    lineNumbers: false, hyphenation: false,
  };

  const literatureMap = new Map(literature.map((l) => [l.id, l]));
  const ac = prepareAcademic(editorJson);
  const body = jsonToHtml(editorJson, literatureMap, ac);
  const endnotes = ac.footnotes.length
    ? `<hr><section class="endnotes"><p style="font-weight:700">Notes</p>${ac.footnotes
        .map((t, i) => `<p class="endnote"><sup>${i + 1}</sup> ${escapeHtml(t)}</p>`)
        .join('')}</section>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title || 'Document')}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.18.0/dist/katex.min.css">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
    body { font-family: Inter, Georgia, serif; background:#e2e8f0; margin:0; padding:20px; color:#1e293b; line-height:1.7; }
    .page { background:#ffffff; margin:0 auto; box-shadow:0 4px 12px rgba(0,0,0,0.08); ${pageSizeCss(cfg.pageSize, cfg.orientation)}; ${marginCss(cfg)}; box-sizing:border-box; }
    h1 { font-size:26px; font-weight:700; margin:18px 0 10px; }
    h2 { font-size:21px; font-weight:600; margin:16px 0 8px; }
    h3 { font-size:17px; font-weight:600; margin:14px 0 6px; }
    p { margin:8px 0; }
    ul { list-style:disc; padding-left:28px; margin:8px 0; }
    ol { list-style:decimal; padding-left:28px; margin:8px 0; }
    blockquote { border-left:4px solid #0284c7; padding-left:16px; margin:12px 0; color:#475569; font-style:italic; }
    table { border-collapse:collapse; width:100%; margin:12px 0; }
    th, td { border:1px solid #cbd5e1; padding:6px 10px; text-align:left; }
    th { background:#f8fafc; font-weight:600; }
    img { max-width:100%; border-radius:6px; margin:8px 0; }
    hr { border:none; border-top:1px solid #cbd5e1; margin:16px 0; }
    code { background:#f1f5f9; padding:2px 6px; border-radius:4px; font-family:ui-monospace,SFMono-Regular,monospace; font-size:12px; }
    pre { background:#f1f5f9; padding:12px 16px; border-radius:8px; overflow-x:auto; font-family:ui-monospace,SFMono-Regular,monospace; font-size:12px; }
    .citation { color:#0284c7; font-style:italic; }
    .task-list-item { list-style:none; }
    .task-list-item input { margin-right:6px; }
    .columns-2 { column-count:2; column-gap:28px; }
    .columns-3 { column-count:3; column-gap:28px; }
    .caption-block { text-align:center; font-size:0.85em; color:#475569; margin:6px 0 14px; }
    .caption-block b { color:#1e293b; }
    .crossref { color:#0284c7; font-weight:600; }
    .footnote-ref { color:#0284c7; font-weight:600; }
    .toc-block { border:1px solid #cbd5e1; border-radius:8px; padding:12px 16px; margin:14px 0; background:#f8fafc; }
    .toc-title { font-weight:700; margin-bottom:8px; }
    .toc-item { padding:2px 0; font-size:0.92em; }
    .endnotes { font-size:0.85em; color:#475569; }
    .endnote { margin:4px 0; }
  </style>
</head>
<body>
  <div class="page ${cfg.columns > 1 ? `columns-${cfg.columns}` : ''}">
    ${title ? `<h1>${escapeHtml(title)}</h1>` : ''}
    ${body}
    ${endnotes}
  </div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function jsonToHtml(json: any, literatureMap: Map<number, LiteratureNote>, ac: AcademicCtx): string {
  if (!json || !json.content) return '<p></p>';
  return json.content.map((n: any) => nodeToHtml(n, literatureMap, ac)).join('');
}

function marksToHtml(text: string, marks: any[] = []): string {
  let html = escapeHtml(text);
  const attrs = getMarkAttrs(marks);
  if (attrs.bold) html = `<strong>${html}</strong>`;
  if (attrs.italic) html = `<em>${html}</em>`;
  if (attrs.underline) html = `<u>${html}</u>`;
  if (attrs.strike) html = `<s>${html}</s>`;
  if (attrs.subscript) html = `<sub>${html}</sub>`;
  if (attrs.superscript) html = `<sup>${html}</sup>`;
  if (attrs.color) html = `<span style="color:${attrs.color}">${html}</span>`;
  if (attrs.highlight) html = `<span style="background:${attrs.highlight}">${html}</span>`;
  if (attrs.fontFamily) html = `<span style="font-family:${attrs.fontFamily}">${html}</span>`;
  return html;
}

function getMarkAttrs(marks: any[] = []) {
  const has = (t: string) => marks.some((m) => m.type === t);
  const ts = marks.find((m) => m.type === 'textStyle')?.attrs || {};
  return {
    bold: has('bold'),
    italic: has('italic'),
    underline: has('underline'),
    strike: has('strike'),
    subscript: has('subscript'),
    superscript: has('superscript'),
    color: ts.color,
    fontFamily: ts.fontFamily,
    highlight: marks.find((m) => m.type === 'highlight')?.attrs?.color,
  };
}

function nodeToHtml(node: any, literatureMap: Map<number, LiteratureNote>, ac: AcademicCtx): string {
  if (node.type === 'paragraph') {
    const align = node.attrs?.textAlign;
    const style = align ? ` style="text-align:${align}"` : '';
    return `<p${style}>${inlineToHtml(node.content || [], literatureMap, ac)}</p>`;
  }
  if (node.type === 'heading') {
    const lvl = node.attrs?.level || 1;
    return `<h${lvl}>${inlineToHtml(node.content || [], literatureMap, ac)}</h${lvl}>`;
  }
  if (node.type === 'bulletList') {
    return `<ul>${(node.content || []).map((n: any) => nodeToHtml(n, literatureMap, ac)).join('')}</ul>`;
  }
  if (node.type === 'orderedList') {
    return `<ol>${(node.content || []).map((n: any) => nodeToHtml(n, literatureMap, ac)).join('')}</ol>`;
  }
  if (node.type === 'taskList') {
    return `<ul class="task-list">${(node.content || []).map((n: any) => nodeToHtml(n, literatureMap, ac)).join('')}</ul>`;
  }
  if (node.type === 'listItem' || node.type === 'taskItem') {
    const checked = node.type === 'taskItem' && node.attrs?.checked ? '<input type="checkbox" checked disabled>' : '';
    const unchecked = node.type === 'taskItem' && !node.attrs?.checked ? '<input type="checkbox" disabled>' : '';
    return `<li class="${node.type === 'taskItem' ? 'task-list-item' : ''}">${checked}${unchecked}${inlineToHtml(node.content || [], literatureMap, ac)}</li>`;
  }
  if (node.type === 'blockquote') {
    return `<blockquote>${(node.content || []).map((n: any) => nodeToHtml(n, literatureMap, ac)).join('')}</blockquote>`;
  }
  if (node.type === 'horizontalRule') return '<hr>';
  if (node.type === 'hardBreak') return '<br>';
  if (node.type === 'table') {
    const rows = (node.content || []).map((tr: any) => {
      const cells = (tr.content || []).map((tc: any) => {
        const tag = tc.type === 'tableHeader' ? 'th' : 'td';
        return `<${tag}>${(tc.content || []).map((n: any) => nodeToHtml(n, literatureMap, ac)).join('')}</${tag}>`;
      }).join('');
      return `<tr>${cells}</tr>`;
    }).join('');
    return `<table>${rows}</table>`;
  }
  if (node.type === 'codeBlock') {
    return `<pre><code>${escapeHtml(node.content?.map((n: any) => n.text).join('') || '')}</code></pre>`;
  }
  if (node.type === 'caption') {
    const target = node.attrs?.uid ? ac.captionMap.get(node.attrs.uid) : undefined;
    const label = target ? captionLabel(target.kind, target.num) : (node.attrs?.kind === 'table' ? 'Table' : 'Figure');
    return `<div class="caption-block"><b>${escapeHtml(label)}${node.attrs?.text ? ': ' : ''}</b>${escapeHtml(node.attrs?.text || '')}</div>`;
  }
  if (node.type === 'toc') {
    const items = ac.headings.map((h) => `<div class="toc-item" style="padding-left:${(h.level - 1) * 16}px">${escapeHtml(h.text || 'Untitled')}</div>`).join('');
    return `<div class="toc-block"><div class="toc-title">Contents</div>${items || '<div class="toc-item">—</div>'}</div>`;
  }
  return '';
}

function inlineToHtml(nodes: any[], literatureMap: Map<number, LiteratureNote>, ac: AcademicCtx): string {
  return nodes
    .map((n) => {
      if (n.type === 'text') { if (n.marks?.some((m: any) => m.type === 'trackedDelete')) return ''; return marksToHtml(n.text || '', n.marks); }
      if (n.type === 'hardBreak') return '<br>';
      if (n.type === 'image') return `<img src="${escapeHtml(n.attrs?.src || '')}" alt="${escapeHtml(n.attrs?.alt || '')}" style="max-width:100%">`;
      if (n.type === 'footnote') {
        ac.fnCounter.n += 1;
        return `<sup class="footnote-ref" title="${escapeHtml(n.attrs?.text || '')}">${ac.fnCounter.n}</sup>`;
      }
      if (n.type === 'crossRef') {
        const target = n.attrs?.uid ? ac.captionMap.get(n.attrs.uid) : undefined;
        return `<span class="crossref">${target ? captionLabel(target.kind, target.num) : '??'}</span>`;
      }
      if (n.type === 'citation') {
        const lit = n.attrs?.literatureId != null ? literatureMap.get(n.attrs.literatureId) : undefined;
        const text = lit
          ? escapeHtml(formatInTextCitation(lit, n.attrs?.style || 'apa', n.attrs?.index ?? undefined))
          : `[${n.attrs?.literatureId ?? '?'}]`;
        return `<span class="citation">${text}</span>`;
      }
      return '';
    })
    .join('');
}
