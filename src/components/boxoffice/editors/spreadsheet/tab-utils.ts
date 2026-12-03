// =====================================================================
// Shared utilities for ribbon tab actions
// =====================================================================

import type { IWorkbookData } from '@univerjs/presets';
import { parseRange } from '../spreadsheet-utils';

export function getFirstSheet(data: IWorkbookData) {
  const sheetId = data.sheetOrder?.[0] ?? Object.keys(data.sheets)[0];
  return data.sheets[sheetId];
}

export function ensureCell(data: IWorkbookData, r: number, c: number) {
  const sheet = getFirstSheet(data);
  if (!sheet.cellData) sheet.cellData = {};
  if (!sheet.cellData[r]) sheet.cellData[r] = {};
  if (!sheet.cellData[r][c]) sheet.cellData[r][c] = {};
  return sheet.cellData[r][c];
}

export function applyToRange(
  data: IWorkbookData,
  rangeRef: string,
  fn: (cell: any, r: number, c: number) => void,
) {
  const { start, end } = parseRange(rangeRef);
  for (let r = start.r; r <= end.r; r++) {
    for (let c = start.c; c <= end.c; c++) {
      const cell = ensureCell(data, r, c);
      fn(cell, r, c);
    }
  }
}

export function applyToActiveCell(
  data: IWorkbookData,
  activeCellRef: string,
  fn: (cell: any, r: number, c: number) => void,
) {
  applyToRange(data, activeCellRef || 'A1', fn);
}

export function sortRange(
  data: IWorkbookData,
  rangeRef: string,
  sortCol: number,
  ascending: boolean,
): IWorkbookData {
  const { start, end } = parseRange(rangeRef);
  if (start.r >= end.r) return data;

  const sheet = getFirstSheet(data);
  const rows: any[][] = [];
  for (let r = start.r; r <= end.r; r++) {
    const row: any[] = [];
    for (let c = start.c; c <= end.c; c++) {
      row.push(sheet.cellData?.[r]?.[c]);
    }
    rows.push(row);
  }

  rows.sort((a, b) => {
    const av = a[sortCol]?.v ?? '';
    const bv = b[sortCol]?.v ?? '';
    if (typeof av === 'number' && typeof bv === 'number') {
      return ascending ? av - bv : bv - av;
    }
    return ascending
      ? String(av).localeCompare(String(bv))
      : String(bv).localeCompare(String(av));
  });

  rows.forEach((row, idx) => {
    const r = start.r + idx;
    if (!sheet.cellData) sheet.cellData = {};
    if (!sheet.cellData[r]) sheet.cellData[r] = {};
    for (let c = start.c; c <= end.c; c++) {
      const localC = c - start.c;
      sheet.cellData[r][c] = row[localC] ?? {};
    }
  });

  return data;
}
