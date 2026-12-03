// =====================================================================
// Statistical analysis sidebar
// =====================================================================

import { useMemo, useState } from 'react';
import { X, Play } from 'lucide-react';
import type { IWorkbookData } from '@univerjs/presets';
import { tTestTwoSample, linearRegression, mean, standardDeviation } from 'simple-statistics';
import { workbookToAoa, parseRange } from '../../spreadsheet-utils';

const TEST_TYPES = [
  { key: 'ttest', label: 'Two-sample t-test', labelZh: '双样本 t 检验' },
  { key: 'anova', label: 'One-way ANOVA', labelZh: '单因素方差分析' },
  { key: 'regression', label: 'Linear regression', labelZh: '线性回归' },
];

interface StatisticalSidebarProps {
  workbookData: IWorkbookData;
  lang: 'en' | 'zh';
  onClose: () => void;
}

function extractSeries(workbookData: IWorkbookData, rangeRef: string): number[][] {
  const { start, end } = parseRange(rangeRef);
  const aoa = workbookToAoa(workbookData as any);
  const series: number[][] = [];
  for (let c = start.c; c <= end.c; c++) series.push([]);
  for (let r = start.r; r <= end.r; r++) {
    for (let c = start.c; c <= end.c; c++) {
      const v = Number(aoa[r]?.[c]);
      if (Number.isFinite(v)) series[c - start.c].push(v);
    }
  }
  return series.filter((s) => s.length > 1);
}

function oneWayAnova(groups: number[][]) {
  const all = groups.flat();
  const grandMean = mean(all);
  const n = all.length;
  const k = groups.length;
  const ssb = groups.reduce((sum, g) => sum + g.length * (mean(g) - grandMean) ** 2, 0);
  const ssw = groups.reduce((sum, g) => sum + g.reduce((s, v) => s + (v - mean(g)) ** 2, 0), 0);
  const dfb = k - 1;
  const dfw = n - k;
  const msb = ssb / dfb;
  const msw = ssw / dfw;
  const f = msw === 0 ? 0 : msb / msw;
  return { f, dfb, dfw, p: NaN };
}

export function StatisticalSidebar({ workbookData, lang, onClose }: StatisticalSidebarProps) {
  const [range, setRange] = useState('A1:B10');
  const [testType, setTestType] = useState('ttest');
  const [result, setResult] = useState<any>(null);
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);

  const series = useMemo(() => extractSeries(workbookData, range), [workbookData, range]);

  const run = () => {
    try {
      if (testType === 'ttest') {
        if (series.length < 2) throw new Error(t('Need two columns', '需要两列数据'));
        const s0 = series[0] as number[];
        const s1 = series[1] as number[];
        const stat = tTestTwoSample(s0, s1);
        if (stat == null) throw new Error(t('t-test failed', 't 检验失败'));
        setResult({
          n1: s0.length, n2: s1.length,
          mean1: mean(s0), mean2: mean(s1),
          sd1: standardDeviation(s0), sd2: standardDeviation(s1),
          t: stat, p: NaN,
          interpretation: Math.abs(stat) > 2 ? t('Significant difference likely', '可能存在显著差异') : t('No significant difference', '无显著差异'),
        });
      } else if (testType === 'anova') {
        if (series.length < 2) throw new Error(t('Need two or more columns', '需要两列及以上数据'));
        const stat = oneWayAnova(series);
        setResult({
          groups: series.length,
          n: series.reduce((a, s) => a + s.length, 0),
          f: stat.f, dfb: stat.dfb, dfw: stat.dfw,
          interpretation: stat.f > 3 ? t('Significant group difference likely', '组间可能存在显著差异') : t('No significant group difference', '组间无显著差异'),
        });
      } else if (testType === 'regression') {
        if (series.length < 2 || series[0].length !== series[1].length) {
          throw new Error(t('Need two equal-length columns', '需要两列等长数据'));
        }
        const points = series[0].map((x, i) => [x, series[1][i]] as [number, number]);
        const reg = linearRegression(points);
        const yMean = mean(series[1]);
        const ssTot = series[1].reduce((s, y) => s + (y - yMean) ** 2, 0);
        const ssRes = points.reduce((s, [x, y]) => s + (y - (reg.m * x + reg.b)) ** 2, 0);
        const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
        setResult({
          n: points.length,
          slope: reg.m, intercept: reg.b,
          equation: `y = ${reg.m.toFixed(4)}x + ${reg.b.toFixed(4)}`,
          r2,
          interpretation: r2 > 0.7 ? t('Strong linear relationship', '强线性关系') : r2 > 0.3 ? t('Moderate linear relationship', '中等线性关系') : t('Weak linear relationship', '弱线性关系'),
        });
      }
    } catch (err: any) {
      showLocalNotice(err.message || t('Analysis failed', '分析失败'));
    }
  };

  const [notice, setNotice] = useState<string | null>(null);
  const showLocalNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  return (
    <div className="spreadsheet-sidebar flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b border-[var(--border-color)]">
        <h4 className="text-sm font-semibold">{t('Statistical Analysis', '统计分析')}</h4>
        <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {notice && <div className="text-xs text-[var(--danger)] bg-[var(--danger-soft)] px-2 py-1 rounded">{notice}</div>}
        <label className="label text-xs">{t('Data range', '数据范围')}</label>
        <input className="input text-xs" value={range} onChange={(e) => setRange(e.target.value)} />

        <label className="label text-xs">{t('Test', '检验')}</label>
        <select className="select text-xs" value={testType} onChange={(e) => setTestType(e.target.value)}>
          {TEST_TYPES.map((t) => <option key={t.key} value={t.key}>{lang === 'zh' ? t.labelZh : t.label}</option>)}
        </select>

        <button onClick={run} className="btn-primary text-xs py-1.5 w-full"><Play className="w-3 h-3" /> {t('Run', '运行')}</button>

        {result && (
          <div className="card p-3 space-y-1 text-xs">
            <div className="font-semibold text-[var(--text-primary)]">{t('Results', '结果')}</div>
            {Object.entries(result).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)] capitalize">{k}</span>
                <span className="text-[var(--text-primary)] font-mono">{String(v)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
