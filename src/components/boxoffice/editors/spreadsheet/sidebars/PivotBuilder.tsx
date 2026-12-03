// =====================================================================
// Pivot builder sidebar (MVP)
// =====================================================================

import { useMemo, useState } from 'react';
import { X, Table2 } from 'lucide-react';
import type { IWorkbookData } from '@univerjs/presets';
import { workbookToAoa, parseRange } from '../../spreadsheet-utils';
import { applyToRange, ensureCell } from '../tab-utils';

interface PivotBuilderProps {
  workbookData: IWorkbookData;
  getWorkbookData: () => IWorkbookData;
  setupUniver: (data: IWorkbookData) => void;
  lang: 'en' | 'zh';
  onClose: () => void;
  showNotice: (msg: string) => void;
}

const AGGREGATIONS = ['SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX'];

export function PivotBuilder({ workbookData, getWorkbookData, setupUniver, lang, onClose, showNotice }: PivotBuilderProps) {
  const [sourceRange, setSourceRange] = useState('A1:C20');
  const [rowField, setRowField] = useState('0');
  const [colField, setColField] = useState('1');
  const [valueField, setValueField] = useState('2');
  const [aggregation, setAggregation] = useState('SUM');
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);

  const { headers, rows } = useMemo(() => {
    const aoa = workbookToAoa(workbookData as any);
    const { start, end } = parseRange(sourceRange);
    const headerRow = aoa[start.r]?.slice(start.c, end.c + 1) || [];
    const dataRows: any[][] = [];
    for (let r = start.r + 1; r <= end.r; r++) {
      dataRows.push(aoa[r]?.slice(start.c, end.c + 1) || []);
    }
    return { headers: headerRow as string[], rows: dataRows };
  }, [workbookData, sourceRange]);

  const pivot = useMemo(() => {
    const rIdx = parseInt(rowField, 10);
    const cIdx = parseInt(colField, 10);
    const vIdx = parseInt(valueField, 10);
    const rowKeys = Array.from(new Set(rows.map((r) => String(r[rIdx] ?? '(blank)')))).sort();
    const colKeys = Array.from(new Set(rows.map((r) => String(r[cIdx] ?? '(blank)')))).sort();
    const map = new Map<string, number[]>();
    rows.forEach((r) => {
      const rk = String(r[rIdx] ?? '(blank)');
      const ck = String(r[cIdx] ?? '(blank)');
      const v = Number(r[vIdx]);
      if (!Number.isFinite(v)) return;
      const key = `${rk}\t${ck}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(v);
    });

    const compute = (values: number[]) => {
      if (!values.length) return '';
      switch (aggregation) {
        case 'SUM': return values.reduce((a, b) => a + b, 0);
        case 'AVERAGE': return values.reduce((a, b) => a + b, 0) / values.length;
        case 'COUNT': return values.length;
        case 'MIN': return Math.min(...values);
        case 'MAX': return Math.max(...values);
        default: return '';
      }
    };

    const body = rowKeys.map((rk) => ({
      rowKey: rk,
      values: colKeys.map((ck) => compute(map.get(`${rk}\t${ck}`) || [])),
    }));
    return { rowKeys, colKeys, body };
  }, [rows, rowField, colField, valueField, aggregation]);

  const insertIntoSheet = () => {
    const data = getWorkbookData();
    const startR = 2;
    const startC = 8;
    applyToRange(data, `${String.fromCharCode(65 + startC)}${startR}:${String.fromCharCode(65 + startC + pivot.colKeys.length)}${startR + pivot.rowKeys.length + 1}`, () => {});
    const setCell = (r: number, c: number, v: any) => {
      const cell = ensureCell(data, r, c);
      cell.v = v;
    };
    setCell(startR, startC, '');
    pivot.colKeys.forEach((ck, i) => setCell(startR, startC + i + 1, ck));
    pivot.body.forEach((row, ri) => {
      setCell(startR + ri + 1, startC, row.rowKey);
      row.values.forEach((v, ci) => setCell(startR + ri + 1, startC + ci + 1, v));
    });
    setupUniver(data);
    showNotice(t('Pivot inserted', '已插入数据透视表'));
  };

  return (
    <div className="spreadsheet-sidebar flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b border-[var(--border-color)]">
        <h4 className="text-sm font-semibold">{t('Pivot Builder', '数据透视表')}</h4>
        <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <label className="label text-xs">{t('Source range', '源范围')}</label>
        <input className="input text-xs" value={sourceRange} onChange={(e) => setSourceRange(e.target.value)} />

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label text-xs">{t('Row field', '行字段')}</label>
            <select className="select text-xs" value={rowField} onChange={(e) => setRowField(e.target.value)}>
              {headers.map((h, i) => <option key={`r-${i}`} value={String(i)}>{h || `Col${i + 1}`}</option>)}
            </select>
          </div>
          <div>
            <label className="label text-xs">{t('Column field', '列字段')}</label>
            <select className="select text-xs" value={colField} onChange={(e) => setColField(e.target.value)}>
              {headers.map((h, i) => <option key={`c-${i}`} value={String(i)}>{h || `Col${i + 1}`}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label text-xs">{t('Values field', '值字段')}</label>
            <select className="select text-xs" value={valueField} onChange={(e) => setValueField(e.target.value)}>
              {headers.map((h, i) => <option key={`v-${i}`} value={String(i)}>{h || `Col${i + 1}`}</option>)}
            </select>
          </div>
          <div>
            <label className="label text-xs">{t('Aggregation', '聚合')}</label>
            <select className="select text-xs" value={aggregation} onChange={(e) => setAggregation(e.target.value)}>
              {AGGREGATIONS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
        </div>

        <button onClick={insertIntoSheet} className="btn-primary text-xs py-1.5 w-full"><Table2 className="w-3 h-3" /> {t('Insert into sheet', '插入到表格')}</button>

        <div className="overflow-auto max-h-48 border border-[var(--border-color)] rounded">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="px-2 py-1 border border-[var(--border-color)] bg-[var(--bg-elevated)]"></th>
                {pivot.colKeys.map((ck) => <th key={ck} className="px-2 py-1 border border-[var(--border-color)] bg-[var(--bg-elevated)]">{ck}</th>)}
              </tr>
            </thead>
            <tbody>
              {pivot.body.map((row) => (
                <tr key={row.rowKey}>
                  <td className="px-2 py-1 border border-[var(--border-color)] font-medium">{row.rowKey}</td>
                  {row.values.map((v, i) => <td key={i} className="px-2 py-1 border border-[var(--border-color)] text-right">{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
