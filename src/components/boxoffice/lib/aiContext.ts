// =====================================================================
// BoxOffice — AI context helpers for any BoxOffice document type
// =====================================================================

import type { Protocol, LiteratureNote } from '@/types';

/** Convert a TipTap JSON document into plain text, preserving citations. */
export function wordDocToPlainText(json: object | string | null): string {
  if (!json) return '';
  let root: unknown;
  if (typeof json === 'string') {
    try {
      root = JSON.parse(json);
    } catch {
      return json;
    }
  } else {
    root = json;
  }
  const chunks: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const n = node as { type?: string; text?: string; attrs?: { id?: number }; content?: unknown[] };
    if (n.type === 'text' && n.text) chunks.push(n.text);
    if (n.type === 'citation' && n.attrs?.id != null) chunks.push(`[cite:${n.attrs.id}]`);
    if (Array.isArray(n.content)) n.content.forEach(walk);
  };
  walk(root);
  return chunks.join(' ').replace(/\s+/g, ' ').trim();
}

/** Convert the first sheet of an Univer workbook into a CSV-like string. */
export function spreadsheetToPlainText(workbookData: unknown): string {
  if (!workbookData || typeof workbookData !== 'object') return '';
  const wb = workbookData as { sheets?: Record<string, unknown> };
  const sheet = Object.values(wb.sheets || {})[0] as {
    cellData?: Record<string, Record<string, { v?: unknown }>>;
  } | undefined;
  if (!sheet) return '';
  const cellData = sheet.cellData || {};
  const rowIndices = Object.keys(cellData)
    .map((r) => parseInt(r, 10))
    .filter((r) => Number.isFinite(r))
    .sort((a, b) => a - b);
  if (rowIndices.length === 0) return '';
  const maxRow = Math.max(...rowIndices);
  const rows: string[] = [];
  for (let r = 0; r <= maxRow; r++) {
    const row = cellData[r] || {};
    const colIndices = Object.keys(row)
      .map((c) => parseInt(c, 10))
      .filter((c) => Number.isFinite(c))
      .sort((a, b) => a - b);
    const maxCol = colIndices.length ? Math.max(...colIndices) : 0;
    const cells: string[] = [];
    for (let c = 0; c <= maxCol; c++) {
      const cell = row[c];
      cells.push(cell?.v != null ? String(cell.v) : '');
    }
    rows.push(cells.join(','));
  }
  return rows.join('\n');
}

/** Convert SlidesData into plain text: title + per-slide text/tables/charts. */
export function slidesToPlainText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const d = data as {
    title?: string;
    theme?: string;
    slides?: {
      elements?: {
        type?: string;
        content?: string;
        data?: string[][];
        title?: string;
      }[];
      notes?: string;
    }[];
  };
  const lines: string[] = [];
  if (d.title) lines.push(`Title: ${d.title}`);
  if (d.theme) lines.push(`Theme: ${d.theme}`);
  (d.slides || []).forEach((slide, idx) => {
    lines.push(`--- Slide ${idx + 1} ---`);
    (slide.elements || []).forEach((el) => {
      if (el.type === 'text' && el.content) lines.push(el.content);
      if (el.type === 'table' && Array.isArray(el.data)) {
        el.data.forEach((row) => lines.push(row.join(' | ')));
      }
      if (el.type === 'chart' && el.title) lines.push(`[Chart: ${el.title}]`);
    });
    if (slide.notes) lines.push(`Notes: ${slide.notes}`);
  });
  return lines.join('\n');
}

function extractCitedLiteratureIds(doc: Protocol): number[] {
  const ids: number[] = [];
  try {
    if (doc.docType === 'word') {
      const json = JSON.parse(doc.description) as { content?: unknown[] };
      const walk = (node: unknown) => {
        if (!node || typeof node !== 'object') return;
        const n = node as { type?: string; attrs?: { id?: number }; content?: unknown[] };
        if (n.type === 'citation' && n.attrs?.id != null) ids.push(Number(n.attrs.id));
        if (Array.isArray(n.content)) n.content.forEach(walk);
      };
      walk(json);
    } else if (doc.docType === 'slides') {
      const data = JSON.parse(doc.description) as { citations?: number[] };
      if (Array.isArray(data.citations)) data.citations.forEach((id) => ids.push(Number(id)));
    } else if (doc.docType === 'spreadsheet') {
      const parsed = JSON.parse(doc.description) as {
        metadata?: { tags?: Record<string, { type?: string; id?: number }> };
      };
      const tags = parsed.metadata?.tags || {};
      Object.values(tags).forEach((tag) => {
        if (tag.type === 'literature' && tag.id != null) ids.push(Number(tag.id));
      });
    }
  } catch {
    // ignore malformed data
  }
  return ids;
}

/**
 * Build a single plain-text context string for any BoxOffice document,
 * including title, body, linked project, and referenced literature.
 */
export function getBoxOfficeDocContext(
  doc: Protocol,
  allProtocols: Protocol[],
  literature: LiteratureNote[],
  projectName?: string,
): string {
  let body = '';
  try {
    if (doc.docType === 'word') {
      body = wordDocToPlainText(JSON.parse(doc.description));
    } else if (doc.docType === 'spreadsheet') {
      const parsed = JSON.parse(doc.description) as { workbook?: unknown };
      body = spreadsheetToPlainText(parsed.workbook);
    } else if (doc.docType === 'slides') {
      body = slidesToPlainText(JSON.parse(doc.description));
    } else {
      body = doc.description;
    }
  } catch {
    body = doc.description;
  }

  const linked = allProtocols
    .filter((p) => p.id !== doc.id && p.projectId === doc.projectId && p.projectId != null)
    .map((p) => `${p.title} (${p.docType})`);

  const citedIds = extractCitedLiteratureIds(doc);
  const refs = literature.filter(
    (l) => l.projectId === doc.projectId || citedIds.includes(l.id),
  );

  const lines: string[] = [
    `Title: ${doc.title}`,
    `Type: ${doc.docType}`,
    `Project: ${projectName || `ID ${doc.projectId ?? 'none'}`}`,
    '---',
    body.slice(0, 8000),
    '---',
    `Linked documents: ${linked.join(', ') || 'none'}`,
    'Referenced literature:',
    ...refs.map((r) => `- ${r.title} (${r.authors}, ${r.year})`),
  ];
  return lines.join('\n');
}
