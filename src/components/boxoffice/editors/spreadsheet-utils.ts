// =====================================================================
// BoxOffice — Spreadsheet serialization helpers
// =====================================================================

import { LocaleType, type IWorkbookData } from '@univerjs/presets';

const DEFAULT_ROWS = 50;
const DEFAULT_COLS = 26;

export interface SpreadsheetCell {
  v?: any;
  f?: string | null;
  s?: any;
}

export interface SpreadsheetSheet {
  id?: string;
  name?: string;
  cellData?: Record<number | string, Record<number | string, SpreadsheetCell>>;
}

export interface SpreadsheetWorkbook {
  sheets: Record<string, SpreadsheetSheet>;
}

export function workbookToAoa(workbook: SpreadsheetWorkbook): any[][] {
  const sheet = Object.values(workbook.sheets)[0];
  if (!sheet) return [[]];
  const cellData = sheet.cellData || {};
  let maxRow = 0;
  let maxCol = 0;
  Object.keys(cellData).forEach((r) => {
    const rowIdx = parseInt(r, 10);
    maxRow = Math.max(maxRow, rowIdx);
    Object.keys(cellData[rowIdx]).forEach((c) => {
      maxCol = Math.max(maxCol, parseInt(c, 10));
    });
  });
  const aoa: any[][] = [];
  for (let r = 0; r <= maxRow; r++) {
    const row: any[] = [];
    for (let c = 0; c <= maxCol; c++) {
      row.push(cellData[r]?.[c]?.v ?? '');
    }
    aoa.push(row);
  }
  return aoa;
}

export function aoaToWorkbook(aoa: any[][], name = 'Sheet1'): IWorkbookData {
  const cellData: Record<number, Record<number, { v: any }>> = {};
  aoa.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val === '' || val == null) return;
      if (!cellData[r]) cellData[r] = {};
      cellData[r][c] = { v: val };
    });
  });
  return {
    id: 'workbook',
    name,
    appVersion: '3.0.0',
    locale: LocaleType.EN_US,
    styles: {},
    sheetOrder: ['sheet-1'],
    sheets: {
      'sheet-1': {
        id: 'sheet-1',
        name,
        rowCount: Math.max(DEFAULT_ROWS, aoa.length + 10),
        columnCount: Math.max(DEFAULT_COLS, Math.max(0, ...aoa.map((r) => r.length)) + 5),
        cellData,
        rowData: {},
        columnData: {},
        defaultColumnWidth: 88,
        defaultRowHeight: 23,
      },
    },
  } as IWorkbookData;
}

export function cellRefToRowCol(ref: string): { r: number; c: number } {
  const match = ref.match(/^([A-Z]+)(\d+)$/i);
  if (!match) return { r: 0, c: 0 };
  const col = match[1].toUpperCase();
  let c = 0;
  for (let i = 0; i < col.length; i++) {
    c = c * 26 + (col.charCodeAt(i) - 64);
  }
  return { r: parseInt(match[2], 10) - 1, c: c - 1 };
}

export function rowColToCellRef(r: number, c: number): string {
  let col = '';
  let n = c + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return `${col}${r + 1}`;
}

export function parseRange(ref: string): { start: { r: number; c: number }; end: { r: number; c: number } } {
  const [startRef, endRef] = ref.split(':');
  const start = cellRefToRowCol(startRef || 'A1');
  const end = endRef ? cellRefToRowCol(endRef) : { ...start };
  return { start, end };
}
