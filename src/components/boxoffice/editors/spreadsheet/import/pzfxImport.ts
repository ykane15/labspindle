// =====================================================================
// Spreadsheet import — GraphPad Prism .pzfx files
// =====================================================================

import { aoaToWorkbook } from '../../spreadsheet-utils';
import type { IWorkbookData } from '@univerjs/presets';

function getText(el: Element | null | undefined): string {
  return el?.textContent?.trim() ?? '';
}

function parseSubcolumn(sub: Element | null): (string | number)[] {
  if (!sub) return [];
  const values: (string | number)[] = [];
  sub.querySelectorAll(':scope > d').forEach((d) => {
    const text = d.textContent?.trim() ?? '';
    if (text === '' || text === 'NaN') {
      values.push('');
    } else {
      const num = Number(text);
      values.push(Number.isFinite(num) ? num : text);
    }
  });
  return values;
}

export function importPzfx(text: string): IWorkbookData {
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Invalid PZFX XML');
  }

  const table = doc.querySelector('Table');
  if (!table) {
    throw new Error('No Table element found in PZFX file');
  }

  const title = getText(table.querySelector('Title')) || 'Imported';

  const xCol = table.querySelector('XColumn');
  const yCols = Array.from(table.querySelectorAll('YColumn'));

  if (!xCol && yCols.length === 0) {
    throw new Error('No XColumn or YColumn elements found in PZFX Table');
  }

  const xSub = xCol?.querySelector('Subcolumn');
  const xValues = xSub ? parseSubcolumn(xSub) : [];
  const maxRows = Math.max(
    xValues.length,
    ...yCols.map((yc) => {
      const sub = yc.querySelector('Subcolumn');
      return sub ? parseSubcolumn(sub).length : 0;
    })
  );

  const ySeries = yCols.map((yc) => {
    const sub = yc.querySelector('Subcolumn');
    return parseSubcolumn(sub);
  });

  const headers: (string | number)[] = [
    getText(xCol?.querySelector('Title')) || 'X',
    ...yCols.map((yc, i) => getText(yc.querySelector('Title')) || `Y${i + 1}`),
  ];

  const aoa: any[][] = [headers];
  for (let r = 0; r < maxRows; r++) {
    const row: any[] = [];
    row.push(xValues[r] ?? '');
    ySeries.forEach((series) => row.push(series[r] ?? ''));
    aoa.push(row);
  }

  return aoaToWorkbook(aoa, title);
}
