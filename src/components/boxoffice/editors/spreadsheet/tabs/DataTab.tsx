// =====================================================================
// Data tab — sort, filter, dedupe, text-to-columns, group
// =====================================================================

import { useState } from 'react';
import { ArrowUpDown, Filter, CopyX, Split, Group, Ungroup } from 'lucide-react';
import type { TabProps } from '../types';
import { ensureCell, getFirstSheet, sortRange } from '../tab-utils';
import { parseRange } from '../../spreadsheet-utils';

export function DataTab({
  getWorkbookData,
  setupUniver,
  metadata,
  setMetadata,
  showNotice,
  lang,
}: TabProps) {
  const [showSort, setShowSort] = useState(false);
  const [sortRangeInput, setSortRangeInput] = useState('A1:A10');
  const [sortCol, setSortCol] = useState(0);
  const [sortAsc, setSortAsc] = useState(true);

  const [showDedupe, setShowDedupe] = useState(false);
  const [dedupeRange, setDedupeRange] = useState('A1:A10');
  const [dedupeCols, setDedupeCols] = useState('0');

  const [showTextToCols, setShowTextToCols] = useState(false);
  const [textColRange, setTextColRange] = useState('A1:A10');
  const [delimiter, setDelimiter] = useState(',');
  const [customDelimiter, setCustomDelimiter] = useState('');

  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);
  const btn = 'btn-secondary text-[10px] py-1 px-2';

  const doSort = () => {
    const data = getWorkbookData();
    sortRange(data, sortRangeInput, sortCol, sortAsc);
    setupUniver(data);
    setShowSort(false);
    showNotice(t('Sorted', '已排序'));
  };

  const toggleAutoFilter = () => {
    setMetadata((prev) => ({ ...prev, autoFilter: !prev.autoFilter }));
    showNotice(t('AutoFilter toggled', '自动筛选已切换'));
  };

  const removeDuplicates = () => {
    const data = getWorkbookData();
    const { start, end } = parseRange(dedupeRange);
    const cols = dedupeCols.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !Number.isNaN(n));
    const seen = new Set<string>();
    const sheet = getFirstSheet(data);
    for (let r = start.r; r <= end.r; r++) {
      const key = cols.map((c) => sheet.cellData?.[r]?.[c]?.v ?? '').join('|');
      if (seen.has(key)) {
        for (let c = start.c; c <= end.c; c++) {
          if (sheet.cellData?.[r]) delete sheet.cellData[r][c];
        }
      } else {
        seen.add(key);
      }
    }
    setupUniver(data);
    setShowDedupe(false);
    showNotice(t('Duplicates removed', '已删除重复项'));
  };

  const textToColumns = () => {
    const data = getWorkbookData();
    const { start, end } = parseRange(textColRange);
    const delim = delimiter === 'custom' ? customDelimiter : delimiter;
    if (!delim) return;
    const sheet = getFirstSheet(data);
    for (let r = start.r; r <= end.r; r++) {
      const cell = sheet.cellData?.[r]?.[start.c];
      const text = String(cell?.v ?? '');
      const parts = text.split(delim);
      parts.forEach((part, i) => {
        const c = ensureCell(data, r, start.c + i);
        c.v = part.trim();
      });
    }
    setupUniver(data);
    setShowTextToCols(false);
    showNotice(t('Text split', '已拆分文本'));
  };

  const groupRows = () => {
    showNotice(t('Row grouping stored in metadata', '行分组已存入元数据'));
    setMetadata((prev) => ({ ...prev, rowGroups: [...(prev.rowGroups || []), 'A1:A10'] }));
  };

  return (
    <div className="spreadsheet-toolbar flex items-center gap-3 px-3 py-2 overflow-x-auto">
      <button onClick={() => setShowSort(true)} className={btn}><ArrowUpDown className="w-3 h-3" /> {t('Sort', '排序')}</button>
      <button onClick={toggleAutoFilter} className={`${btn} ${metadata.autoFilter ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}>
        <Filter className="w-3 h-3" /> {t('Filter', '筛选')}
      </button>
      <button onClick={() => setShowDedupe(true)} className={btn}><CopyX className="w-3 h-3" /> {t('Remove Duplicates', '删除重复项')}</button>
      <button onClick={() => setShowTextToCols(true)} className={btn}><Split className="w-3 h-3" /> {t('Text to Columns', '分列')}</button>
      <button onClick={groupRows} className={btn}><Group className="w-3 h-3" /> {t('Group', '分组')}</button>
      <button onClick={() => setMetadata((prev) => ({ ...prev, rowGroups: [] }))} className={btn}><Ungroup className="w-3 h-3" /> {t('Ungroup', '取消分组')}</button>

      {showSort && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/40" onClick={() => setShowSort(false)} />
          <div className="relative card p-4 w-80">
            <h4 className="text-sm font-semibold mb-2">{t('Sort', '排序')}</h4>
            <input className="input text-xs mb-2" value={sortRangeInput} onChange={(e) => setSortRangeInput(e.target.value)} placeholder="A1:B10" />
            <input type="number" min={0} className="input text-xs mb-2" value={sortCol} onChange={(e) => setSortCol(parseInt(e.target.value, 10) || 0)} placeholder={t('Column index', '列索引')} />
            <select className="select text-xs mb-2" value={sortAsc ? 'asc' : 'desc'} onChange={(e) => setSortAsc(e.target.value === 'asc')}>
              <option value="asc">{t('Ascending', '升序')}</option>
              <option value="desc">{t('Descending', '降序')}</option>
            </select>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowSort(false)} className="btn-ghost text-xs py-1">{t('Cancel', '取消')}</button>
              <button onClick={doSort} className="btn-primary text-xs py-1">{t('OK', '确定')}</button>
            </div>
          </div>
        </div>
      )}

      {showDedupe && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/40" onClick={() => setShowDedupe(false)} />
          <div className="relative card p-4 w-80">
            <h4 className="text-sm font-semibold mb-2">{t('Remove Duplicates', '删除重复项')}</h4>
            <input className="input text-xs mb-2" value={dedupeRange} onChange={(e) => setDedupeRange(e.target.value)} placeholder="A1:C10" />
            <input className="input text-xs mb-2" value={dedupeCols} onChange={(e) => setDedupeCols(e.target.value)} placeholder="0,1" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowDedupe(false)} className="btn-ghost text-xs py-1">{t('Cancel', '取消')}</button>
              <button onClick={removeDuplicates} className="btn-primary text-xs py-1">{t('OK', '确定')}</button>
            </div>
          </div>
        </div>
      )}

      {showTextToCols && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/40" onClick={() => setShowTextToCols(false)} />
          <div className="relative card p-4 w-80">
            <h4 className="text-sm font-semibold mb-2">{t('Text to Columns', '分列')}</h4>
            <input className="input text-xs mb-2" value={textColRange} onChange={(e) => setTextColRange(e.target.value)} placeholder="A1:A10" />
            <select className="select text-xs mb-2" value={delimiter} onChange={(e) => setDelimiter(e.target.value)}>
              <option value=",">{t('Comma', '逗号')}</option>
              <option value="\t">{t('Tab', '制表符')}</option>
              <option value=";">{t('Semicolon', '分号')}</option>
              <option value=" ">{t('Space', '空格')}</option>
              <option value="custom">{t('Custom', '自定义')}</option>
            </select>
            {delimiter === 'custom' && (
              <input className="input text-xs mb-2" value={customDelimiter} onChange={(e) => setCustomDelimiter(e.target.value)} placeholder={t('Delimiter', '分隔符')} />
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowTextToCols(false)} className="btn-ghost text-xs py-1">{t('Cancel', '取消')}</button>
              <button onClick={textToColumns} className="btn-primary text-xs py-1">{t('OK', '确定')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
