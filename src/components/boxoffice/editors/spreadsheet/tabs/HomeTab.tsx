// =====================================================================
// Home tab — font, alignment, borders, number formats
// =====================================================================

import { useState } from 'react';
import { Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, AlignVerticalJustifyCenter, ArrowUp, ArrowDown, Minus, Grid3X3 } from 'lucide-react';
import type { TabProps } from '../types';
import { applyToActiveCell, ensureCell, sortRange } from '../tab-utils';
import { parseRange } from '../../spreadsheet-utils';

const NUMBER_FORMATS = [
  { key: 'General', label: 'General', labelZh: '常规' },
  { key: '0.00', label: 'Number', labelZh: '数值' },
  { key: '0.00E+00', label: 'Scientific', labelZh: '科学计数' },
  { key: '$#,##0.00', label: 'Currency', labelZh: '货币' },
  { key: '0.00%', label: 'Percentage', labelZh: '百分比' },
  { key: 'yyyy-mm-dd', label: 'Date', labelZh: '日期' },
  { key: 'hh:mm:ss', label: 'Time', labelZh: '时间' },
  { key: '@', label: 'Text', labelZh: '文本' },
];

export function HomeTab({
  getWorkbookData,
  setupUniver,
  activeCellRef,
  showNotice,
  lang,
}: TabProps) {
  const [fillColor, setFillColor] = useState('#ffffff');
  const [fontColor, setFontColor] = useState('#000000');
  const [range, setRange] = useState('A1:A10');

  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);

  const patchSelection = (fn: (cell: any) => void) => {
    const data = getWorkbookData();
    applyToActiveCell(data, activeCellRef.current, fn);
    setupUniver(data);
  };

  const patchStyle = (patch: any) => {
    patchSelection((cell) => {
      cell.s = { ...(cell.s || {}), ...patch };
    });
  };

  const setBorder = (type: 'all' | 'outside' | 'inside' | 'none') => {
    const data = getWorkbookData();
    const { start, end } = parseRange(activeCellRef.current || 'A1');
    const isSingle = start.r === end.r && start.c === end.c;
    for (let r = start.r; r <= end.r; r++) {
      for (let c = start.c; c <= end.c; c++) {
        const cell = ensureCell(data, r, c);
        const s = (cell.s = (cell.s as any) || {});
        const borderDef = type === 'none' ? undefined : { style: 1, color: { rgb: '000000' } };
        if (type === 'all' || type === 'outside') {
          s.bd = {
            t: r === start.r ? borderDef : undefined,
            b: r === end.r ? borderDef : undefined,
            l: c === start.c ? borderDef : undefined,
            r: c === end.c ? borderDef : undefined,
          };
          if (type === 'all') {
            s.bd = {
              t: borderDef,
              b: borderDef,
              l: borderDef,
              r: borderDef,
            };
          }
        } else if (type === 'inside' && !isSingle) {
          s.bd = {
            b: r !== end.r ? borderDef : undefined,
            r: c !== end.c ? borderDef : undefined,
          };
        }
        if (type === 'none') s.bd = undefined;
      }
    }
    setupUniver(data);
  };

  const applyFormat = (fmt: string) => {
    patchSelection((cell) => {
      cell.s = { ...(cell.s || {}), n: { pattern: fmt } };
    });
  };

  const quickSort = (ascending: boolean) => {
    const data = getWorkbookData();
    try {
      const { start } = parseRange(range);
      sortRange(data, range, start.c, ascending);
      setupUniver(data);
      showNotice(t('Sorted', '已排序'));
    } catch {
      showNotice(t('Invalid range', '范围无效'));
    }
  };

  const btn = 'btn-secondary text-[10px] py-1 px-2';

  return (
    <div className="spreadsheet-toolbar flex items-center gap-3 px-3 py-2 overflow-x-auto">
      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <button onClick={() => patchStyle({ bl: 1 })} className={btn} title={t('Bold', '加粗')}><Bold className="w-3 h-3" /></button>
        <button onClick={() => patchStyle({ it: 1 })} className={btn} title={t('Italic', '斜体')}><Italic className="w-3 h-3" /></button>
        <button onClick={() => patchStyle({ ul: { s: 1 } })} className={btn} title={t('Underline', '下划线')}><Underline className="w-3 h-3" /></button>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <label className="text-[10px] text-[var(--text-muted)]">{t('Fill', '填充')}</label>
        <input
          type="color"
          value={fillColor}
          onChange={(e) => {
            setFillColor(e.target.value);
            patchStyle({ bg: { rgb: e.target.value.replace('#', '') } });
          }}
          className="w-6 h-6 p-0 border-0 rounded cursor-pointer"
        />
        <label className="text-[10px] text-[var(--text-muted)] ml-1">{t('Font', '字体')}</label>
        <input
          type="color"
          value={fontColor}
          onChange={(e) => {
            setFontColor(e.target.value);
            patchStyle({ cl: { rgb: e.target.value.replace('#', '') } });
          }}
          className="w-6 h-6 p-0 border-0 rounded cursor-pointer"
        />
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <button onClick={() => setBorder('all')} className={btn} title={t('All borders', '所有框线')}><Grid3X3 className="w-3 h-3" /></button>
        <button onClick={() => setBorder('outside')} className={btn} title={t('Outside borders', '外侧框线')}><Minus className="w-3 h-3" /></button>
        <button onClick={() => setBorder('inside')} className={btn} title={t('Inside borders', '内部框线')}><div className="grid grid-cols-2 gap-px w-3 h-3"><span className="border border-current" /><span className="border border-current" /><span className="border border-current" /><span className="border border-current" /></div></button>
        <button onClick={() => setBorder('none')} className={btn} title={t('No borders', '无框线')}>{t('None', '无')}</button>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <button onClick={() => patchStyle({ ht: 1 })} className={btn} title={t('Align left', '左对齐')}><AlignLeft className="w-3 h-3" /></button>
        <button onClick={() => patchStyle({ ht: 2 })} className={btn} title={t('Align center', '居中')}><AlignCenter className="w-3 h-3" /></button>
        <button onClick={() => patchStyle({ ht: 3 })} className={btn} title={t('Align right', '右对齐')}><AlignRight className="w-3 h-3" /></button>
        <button onClick={() => patchStyle({ vt: 2 })} className={btn} title={t('Middle', '垂直居中')}><AlignVerticalJustifyCenter className="w-3 h-3" /></button>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <button onClick={() => patchStyle({ tb: 2 })} className={btn}>{t('Wrap', '自动换行')}</button>
        <button onClick={() => patchStyle({ tb: 1 })} className={btn}>{t('Merge', '合并')}</button>
        <button onClick={() => patchStyle({ tb: 0 })} className={btn}>{t('Unmerge', '取消合并')}</button>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <select
          className="select text-[10px] py-1 px-2 min-w-[80px]"
          onChange={(e) => applyFormat(e.target.value)}
          defaultValue=""
        >
          <option value="" disabled>{t('Number format', '数字格式')}</option>
          {NUMBER_FORMATS.map((f) => (
            <option key={f.key} value={f.key}>{lang === 'zh' ? f.labelZh : f.label}</option>
          ))}
        </select>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <input
          className="input text-[10px] py-1 px-2 w-28"
          value={range}
          onChange={(e) => setRange(e.target.value)}
          placeholder="A1:A10"
        />
        <button onClick={() => quickSort(true)} className={btn}><ArrowUp className="w-3 h-3" /> A-Z</button>
        <button onClick={() => quickSort(false)} className={btn}><ArrowDown className="w-3 h-3" /> Z-A</button>
      </div>
    </div>
  );
}
