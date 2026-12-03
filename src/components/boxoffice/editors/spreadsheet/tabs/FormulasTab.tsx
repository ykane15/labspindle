// =====================================================================
// Formulas tab — categorized functions and named ranges
// =====================================================================

import { useState } from 'react';
import type { TabProps } from '../types';
import { applyToActiveCell } from '../tab-utils';

const CATEGORIES = [
  {
    key: 'math',
    label: 'Math',
    labelZh: '数学',
    fns: ['SUM', 'PRODUCT', 'POWER', 'SQRT', 'ABS', 'ROUND', 'LOG', 'EXP'],
  },
  {
    key: 'statistical',
    label: 'Statistical',
    labelZh: '统计',
    fns: ['AVERAGE', 'MEDIAN', 'STDEV', 'VAR', 'MIN', 'MAX', 'COUNT', 'CORREL'],
  },
  {
    key: 'logical',
    label: 'Logical',
    labelZh: '逻辑',
    fns: ['IF', 'AND', 'OR', 'NOT', 'TRUE', 'FALSE'],
  },
  {
    key: 'lookup',
    label: 'Lookup',
    labelZh: '查找',
    fns: ['VLOOKUP', 'HLOOKUP', 'INDEX', 'MATCH'],
  },
  {
    key: 'text',
    label: 'Text',
    labelZh: '文本',
    fns: ['CONCAT', 'LEFT', 'RIGHT', 'MID', 'LEN', 'TRIM', 'UPPER', 'LOWER'],
  },
  {
    key: 'datetime',
    label: 'Date / Time',
    labelZh: '日期/时间',
    fns: ['TODAY', 'NOW', 'DATE', 'TIME', 'YEAR', 'MONTH', 'DAY'],
  },
  {
    key: 'reference',
    label: 'Reference',
    labelZh: '引用',
    fns: ['OFFSET', 'INDIRECT', 'ADDRESS', 'COLUMN', 'ROW'],
  },
];

export function FormulasTab({
  getWorkbookData,
  setupUniver,
  activeCellRef,
  metadata,
  setMetadata,
  showNotice,
  lang,
}: TabProps) {
  const [category, setCategory] = useState('math');
  const [rangeName, setRangeName] = useState('');
  const [rangeValue, setRangeValue] = useState('');
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);
  const btn = 'btn-secondary text-[10px] py-1 px-2';

  const insertFunction = (fn: string) => {
    const data = getWorkbookData();
    applyToActiveCell(data, activeCellRef.current, (cell) => {
      const examples: Record<string, string> = {
        SUM: '=SUM(A1:A10)', AVERAGE: '=AVERAGE(A1:A10)', COUNT: '=COUNT(A1:A10)',
        MIN: '=MIN(A1:A10)', MAX: '=MAX(A1:A10)', STDEV: '=STDEV(A1:A10)',
        VLOOKUP: '=VLOOKUP(A1,B1:C10,2,FALSE)', IF: '=IF(A1>0,"yes","no")',
        CONCAT: '=CONCAT(A1," ",B1)', TODAY: '=TODAY()',
      };
      cell.f = examples[fn] || `=${fn}()`;
    });
    setupUniver(data);
  };

  const addNamedRange = () => {
    if (!rangeName.trim() || !rangeValue.trim()) return;
    setMetadata((prev) => ({
      ...prev,
      namedRanges: { ...(prev.namedRanges || {}), [rangeName.trim()]: rangeValue.trim() },
    }));
    setRangeName('');
    setRangeValue('');
    showNotice(t('Named range added', '已添加命名区域'));
  };

  const cat = CATEGORIES.find((c) => c.key === category) || CATEGORIES[0];

  return (
    <div className="spreadsheet-toolbar flex items-center gap-3 px-3 py-2 overflow-x-auto">
      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <select
          className="select text-[10px] py-1 px-2"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>{lang === 'zh' ? c.labelZh : c.label}</option>
          ))}
        </select>
        {cat.fns.map((fn) => (
          <button key={fn} onClick={() => insertFunction(fn)} className={btn}>
            {fn}
          </button>
        ))}
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <input
          className="input text-[10px] py-1 px-2 w-24"
          value={rangeName}
          onChange={(e) => setRangeName(e.target.value)}
          placeholder={t('Name', '名称')}
        />
        <input
          className="input text-[10px] py-1 px-2 w-24"
          value={rangeValue}
          onChange={(e) => setRangeValue(e.target.value)}
          placeholder="A1:B10"
        />
        <button onClick={addNamedRange} className={btn}>{t('Add', '添加')}</button>
      </div>

      {metadata.namedRanges && Object.keys(metadata.namedRanges).length > 0 && (
        <div className="spreadsheet-toolbar-group flex items-center gap-1">
          <span className="text-[10px] text-[var(--text-muted)]">{t('Names', '命名')}</span>
          {Object.entries(metadata.namedRanges).map(([name, range]) => (
            <span key={name} className="badge bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              {name}={range}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
