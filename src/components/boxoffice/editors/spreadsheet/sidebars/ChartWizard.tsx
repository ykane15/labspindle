// =====================================================================
// Chart Wizard sidebar
// =====================================================================

import { useMemo, useRef, useState } from 'react';
import {
  BarChart, Bar, LineChart, Line, ScatterChart, Scatter, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { X, Download, Copy } from 'lucide-react';
import type { IWorkbookData } from '@univerjs/presets';
import { workbookToAoa, parseRange } from '../../spreadsheet-utils';
import { copyLabSpindleObject } from '../../../lib/clipboard';

const CHART_TYPES = [
  { key: 'column', label: 'Column', labelZh: '柱形图' },
  { key: 'bar', label: 'Bar', labelZh: '条形图' },
  { key: 'line', label: 'Line', labelZh: '折线图' },
  { key: 'scatter', label: 'Scatter', labelZh: '散点图' },
  { key: 'pie', label: 'Pie', labelZh: '饼图' },
  { key: 'area', label: 'Area', labelZh: '面积图' },
  { key: 'histogram', label: 'Histogram', labelZh: '直方图' },
  { key: 'box', label: 'Box & Whisker', labelZh: '箱线图' },
];

const COLORS = ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#ec4899', '#6366f1'];

interface ChartWizardProps {
  workbookData: IWorkbookData;
  lang: 'en' | 'zh';
  onClose: () => void;
  onCopyForManuscript?: (token: string) => void;
  showNotice?: (msg: string) => void;
}

function parseNumericData(workbookData: IWorkbookData, rangeRef: string) {
  const aoa = workbookToAoa(workbookData as any);
  const { start, end } = parseRange(rangeRef);
  const headers: string[] = [];
  const series: number[][] = [];
  for (let c = start.c; c <= end.c; c++) {
    headers.push(String(aoa[start.r]?.[c] ?? `Col${c - start.c + 1}`));
    series.push([]);
  }
  for (let r = start.r + 1; r <= end.r; r++) {
    for (let c = start.c; c <= end.c; c++) {
      const v = Number(aoa[r]?.[c]);
      if (Number.isFinite(v)) series[c - start.c].push(v);
    }
  }
  return { headers, series };
}

function computeHistogram(values: number[], bins = 10) {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = (max - min) / bins || 1;
  const counts = new Array(bins).fill(0);
  values.forEach((v) => {
    const idx = Math.min(bins - 1, Math.floor((v - min) / step));
    counts[idx]++;
  });
  return counts.map((count, i) => ({
    name: `${(min + i * step).toFixed(2)}-${(min + (i + 1) * step).toFixed(2)}`,
    value: count,
  }));
}

function computeBoxWhisker(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const median = sorted[Math.floor(sorted.length * 0.5)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  return { min, q1, median, q3, max };
}

export function ChartWizard({ workbookData, lang, onClose, onCopyForManuscript, showNotice }: ChartWizardProps) {
  const [range, setRange] = useState('A1:B10');
  const [chartType, setChartType] = useState('column');
  const [title, setTitle] = useState('');
  const [xLabel, setXLabel] = useState('');
  const [yLabel, setYLabel] = useState('');
  const [showLegend, setShowLegend] = useState(true);
  const [showTrendline, setShowTrendline] = useState(false);
  const [showErrorBars, setShowErrorBars] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);

  const { headers, series, rows } = useMemo(() => {
    const aoa = workbookToAoa(workbookData as any);
    const { start, end } = parseRange(range);
    const dataRows: any[] = [];
    const hasHeader = Number.isNaN(Number(aoa[start.r]?.[start.c]));
    const dataStart = hasHeader ? start.r + 1 : start.r;
    const cats = hasHeader
      ? aoa[start.r]?.slice(start.c, end.c + 1)
      : Array.from({ length: end.c - start.c + 1 }, (_, i) => `X${i + 1}`);
    for (let r = dataStart; r <= end.r; r++) {
      const row: any = {};
      cats.forEach((cat: any, i: number) => {
        row[cat] = aoa[r]?.[start.c + i];
      });
      dataRows.push(row);
    }
    const numeric = parseNumericData(workbookData, range);
    return { headers: cats as string[], series: numeric.series, rows: dataRows };
  }, [workbookData, range]);

  const histogramData = useMemo(() => {
    if (chartType !== 'histogram' || !series.length) return [];
    return computeHistogram(series[0] || []);
  }, [chartType, series]);

  const boxData = useMemo(() => {
    if (chartType !== 'box' || !series.length) return [];
    return series.map((s, i) => {
      const box = computeBoxWhisker(s);
      return box ? { name: headers[i] || `S${i + 1}`, ...box } : null;
    }).filter(Boolean) as { name: string; min: number; q1: number; median: number; q3: number; max: number }[];
  }, [chartType, series, headers]);

  const renderChart = () => {
    if (chartType === 'histogram') {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={histogramData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" fill={COLORS[0]} />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (chartType === 'box') {
      return (
        <div className="h-full flex items-end justify-around px-4 pb-6">
          {boxData.map((box, i) => (
            box && (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className="relative w-12 h-40 border border-[var(--border-color)] bg-[var(--bg-elevated)]">
                  <div className="absolute left-0 right-0 border-t border-[var(--text-secondary)]" style={{ top: `${100 - ((box.max - box.min) / (box.max - box.min || 1)) * 100}%` }} />
                  <div className="absolute left-0 right-0 border-t border-[var(--text-secondary)]" style={{ top: `${100 - ((box.q3 - box.min) / (box.max - box.min || 1)) * 100}%` }} />
                  <div className="absolute left-0 right-0 border-t border-[var(--primary)]" style={{ top: `${100 - ((box.median - box.min) / (box.max - box.min || 1)) * 100}%` }} />
                  <div className="absolute left-0 right-0 border-t border-[var(--text-secondary)]" style={{ top: `${100 - ((box.q1 - box.min) / (box.max - box.min || 1)) * 100}%` }} />
                  <div className="absolute inset-x-2 top-0 bottom-0 border-x border-[var(--text-secondary)]" style={{ top: `${100 - ((box.q3 - box.min) / (box.max - box.min || 1)) * 100}%`, bottom: `${((box.q1 - box.min) / (box.max - box.min || 1)) * 100}%` }} />
                </div>
                <span className="text-[10px] text-[var(--text-secondary)]">{box.name}</span>
              </div>
            )
          ))}
        </div>
      );
    }

    if (chartType === 'pie') {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows.map((r, i) => ({ name: headers[0] || i, value: Number(r[headers[1]]) || 0 }))} dataKey="value" nameKey="name" outerRadius={80}>
              {rows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            {showLegend && <Legend />}
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      );
    }

    if (chartType === 'scatter') {
      const scatterData = rows.map((r) => ({ x: Number(r[headers[0]]) || 0, y: Number(r[headers[1]]) || 0 }));
      return (
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" dataKey="x" name={xLabel || headers[0]} />
            <YAxis type="number" dataKey="y" name={yLabel || headers[1]} />
            <Tooltip />
            <Scatter data={scatterData} fill={COLORS[0]} />
          </ScatterChart>
        </ResponsiveContainer>
      );
    }

    const ChartComponent = chartType === 'bar' ? BarChart : chartType === 'line' ? LineChart : AreaChart;
    return (
      <ResponsiveContainer width="100%" height="100%">
        <ChartComponent data={rows}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey={headers[0]} label={{ value: xLabel, position: 'insideBottom', offset: -2 }} />
          <YAxis label={{ value: yLabel, angle: -90, position: 'insideLeft' }} />
          <Tooltip />
          {showLegend && <Legend />}
          {headers.slice(1).map((h, i) =>
            chartType === 'bar' ? (
              <Bar key={h} dataKey={h} fill={COLORS[i % COLORS.length]} />
            ) : chartType === 'line' ? (
              <Line key={h} type="monotone" dataKey={h} stroke={COLORS[i % COLORS.length]} strokeWidth={2} />
            ) : (
              <Area key={h} type="monotone" dataKey={h} stroke={COLORS[i % COLORS.length]} fill={COLORS[i % COLORS.length]} fillOpacity={0.3} />
            )
          )}
        </ChartComponent>
      </ResponsiveContainer>
    );
  };

  function svgToDataUrl(svg: SVGElement): string {
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const bytes = new TextEncoder().encode(source);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    const base64 = window.btoa(binary);
    return `data:image/svg+xml;base64,${base64}`;
  }

  const exportPng = () => {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title || 'chart'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice?.(t('Chart exported', '图表已导出'));
  };

  const copyChartFor = async (target: 'word' | 'slides') => {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) return;
    const rect = chartRef.current?.getBoundingClientRect();
    const dataUrl = svgToDataUrl(svg);
    await copyLabSpindleObject('chart', {
      src: dataUrl,
      title,
      width: Math.round(rect?.width || 400),
      height: Math.round(rect?.height || 300),
      target,
    });
    showNotice?.(
      target === 'word'
        ? t('Copied chart for Word', '已复制图表到 Word')
        : t('Copied chart for Slides', '已复制图表到幻灯片'),
    );
    onCopyForManuscript?.(dataUrl);
  };

  return (
    <div className="spreadsheet-sidebar flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b border-[var(--border-color)]">
        <h4 className="text-sm font-semibold">{t('Chart Wizard', '图表向导')}</h4>
        <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <label className="label text-xs">{t('Data range', '数据范围')}</label>
        <input className="input text-xs" value={range} onChange={(e) => setRange(e.target.value)} />

        <label className="label text-xs">{t('Chart type', '图表类型')}</label>
        <select className="select text-xs" value={chartType} onChange={(e) => setChartType(e.target.value)}>
          {CHART_TYPES.map((c) => <option key={c.key} value={c.key}>{lang === 'zh' ? c.labelZh : c.label}</option>)}
        </select>

        <label className="label text-xs">{t('Title', '标题')}</label>
        <input className="input text-xs" value={title} onChange={(e) => setTitle(e.target.value)} />

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label text-xs">{t('X-axis', 'X 轴')}</label>
            <input className="input text-xs" value={xLabel} onChange={(e) => setXLabel(e.target.value)} />
          </div>
          <div>
            <label className="label text-xs">{t('Y-axis', 'Y 轴')}</label>
            <input className="input text-xs" value={yLabel} onChange={(e) => setYLabel(e.target.value)} />
          </div>
        </div>

        <div className="space-y-1">
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input type="checkbox" checked={showLegend} onChange={(e) => setShowLegend(e.target.checked)} className="accent-[var(--primary)]" /> {t('Legend', '图例')}
          </label>
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input type="checkbox" checked={showTrendline} onChange={(e) => setShowTrendline(e.target.checked)} className="accent-[var(--primary)]" /> {t('Trendline', '趋势线')}
          </label>
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input type="checkbox" checked={showErrorBars} onChange={(e) => setShowErrorBars(e.target.checked)} className="accent-[var(--primary)]" /> {t('Error bars', '误差线')}
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={exportPng} className="btn-secondary text-xs py-1.5"><Download className="w-3 h-3" /> {t('Export', '导出')}</button>
          <button onClick={() => copyChartFor('word')} className="btn-primary text-xs py-1.5"><Copy className="w-3 h-3" /> {t('Copy for Word', '复制到 Word')}</button>
          <button onClick={() => copyChartFor('slides')} className="btn-primary text-xs py-1.5 col-span-2"><Copy className="w-3 h-3" /> {t('Copy for Slides', '复制到幻灯片')}</button>
        </div>
      </div>
      <div ref={chartRef} className="h-64 border-t border-[var(--border-color)] p-2 bg-[var(--bg-input)]">
        <div className="text-xs font-medium text-center mb-1">{title}</div>
        {renderChart()}
      </div>
    </div>
  );
}
