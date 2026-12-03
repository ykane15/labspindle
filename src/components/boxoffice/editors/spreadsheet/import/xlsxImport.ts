// =====================================================================
// Spreadsheet import — XLSX files via xlsx
// =====================================================================

import * as XLSX from 'xlsx';
import { aoaToWorkbook } from '../../spreadsheet-utils';
import type { IWorkbookData } from '@univerjs/presets';

export function importXlsx(arrayBuffer: ArrayBuffer): IWorkbookData {
  const data = new Uint8Array(arrayBuffer);
  const wb = XLSX.read(data, { type: 'array' });
  if (!wb.SheetNames.length) {
    throw new Error('Excel workbook contains no sheets');
  }
  const ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }) as any[][];
  const normalized = aoa.map((row) =>
    row.map((cell) => (cell instanceof Date ? cell.toISOString() : cell))
  );
  return aoaToWorkbook(normalized, wb.SheetNames[0]);
}
