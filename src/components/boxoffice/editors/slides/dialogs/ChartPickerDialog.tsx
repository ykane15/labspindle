// =====================================================================
// BoxOffice Slides — Chart picker dialog
// =====================================================================

import { useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { useStore } from '@/stores';
import { workbookToAoa } from '../../spreadsheet-utils';
import type { SlideElement, ChartDataPoint } from '../types';
import { CANVAS_W, CANVAS_H } from '../types';
import { genId } from '../utils';

type ChartType = 'bar' | 'line' | 'pie';

interface Props {
  lang: 'en' | 'zh';
  onInsert: (el: SlideElement) => void;
  onClose: () => void;
}

const DEFAULT_DATA: ChartDataPoint[] = [
  { name: 'A', value: 30 },
  { name: 'B', value: 45 },
  { name: 'C', value: 22 },
  { name: 'D', value: 60 },
];

const COLORS = ['#0284c7', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function ChartPickerDialog({ lang, onInsert, onClose }: Props) {
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [spreadsheetId, setSpreadsheetId] = useState<string>('');
  const [data, setData] = useState<ChartDataPoint[]>(DEFAULT_DATA);
  const chartRef = useRef<HTMLDivElement>(null);

  const protocols = useStore((s) => s.protocols);
  const spreadsheets = useMemo(() => protocols.filter((p) => p.docType === 'spreadsheet'), [protocols]);

  const loadSpreadsheet = (id: string) => {
    setSpreadsheetId(id);
    if (!id) {
      setData(DEFAULT_DATA);
      return;
    }
    const p = protocols.find((x) => x.id === Number(id));
    if (!p?.description) return;
    try {
      const wb = JSON.parse(p.description);
      const aoa = workbookToAoa(wb);
      const rows = aoa.slice(1).filter((r) => r.length >= 2);
      const parsed: ChartDataPoint[] = rows.map((r) => ({
        name: String(r[0] ?? ''),
        value: Number(r[1] ?? 0),
      }));
      setData(parsed.length ? parsed : DEFAULT_DATA);
    } catch {
      setData(DEFAULT_DATA);
    }
  };

  const handleInsert = async () => {
    if (!chartRef.current) return;
    const svg = chartRef.current.querySelector('svg') as SVGSVGElement | null;
    let src = '';
    if (svg) {
      const serializer = new XMLSerializer();
      src = `data:image/svg+xml;utf8,${encodeURIComponent(serializer.serializeToString(svg))}`;
    }
    const el: SlideElement = {
      id: genId(),
      type: 'chart',
      x: CANVAS_W / 2 - 200,
      y: CANVAS_H / 2 - 150,
      w: 400,
      h: 300,
      src,
      data: { type: chartType, values: data },
      style: { color: '#0f172a' },
    };
    onInsert(el);
    onClose();
  };

  const t = {
    title: lang === 'zh' ? '插入图表' : 'Insert Chart',
    type: lang === 'zh' ? '图表类型' : 'Chart type',
    source: lang === 'zh' ? '数据源' : 'Data source',
    none: lang === 'zh' ? '无（使用示例数据）' : 'None (use sample data)',
    preview: lang === 'zh' ? '预览' : 'Preview',
    insert: lang === 'zh' ? '插入' : 'Insert',
    cancel: lang === 'zh' ? '取消' : 'Cancel',
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-2xl p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">{t.title}</h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="label">{t.type}</label>
            <select className="select" value={chartType} onChange={(e) => setChartType(e.target.value as ChartType)}>
              <option value="bar">{lang === 'zh' ? '柱状图' : 'Bar'}</option>
              <option value="line">{lang === 'zh' ? '折线图' : 'Line'}</option>
              <option value="pie">{lang === 'zh' ? '饼图' : 'Pie'}</option>
            </select>
          </div>
          <div>
            <label className="label">{t.source}</label>
            <select className="select" value={spreadsheetId} onChange={(e) => loadSpreadsheet(e.target.value)}>
              <option value="">{t.none}</option>
              {spreadsheets.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </div>
        </div>
        <label className="label">{t.preview}</label>
        <div ref={chartRef} className="border border-[var(--border-color)] rounded p-2 h-64 bg-white">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value">{data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar>
              </BarChart>
            ) : chartType === 'line' ? (
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="value" stroke={COLORS[0]} strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            ) : (
              <PieChart>
                <Tooltip />
                <Legend />
                <Pie data={data} dataKey="value" nameKey="name" outerRadius={80} label>
                  {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
              </PieChart>
            )}
          </ResponsiveContainer>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="btn-ghost text-xs">{t.cancel}</button>
          <button onClick={handleInsert} className="btn-primary text-xs">{t.insert}</button>
        </div>
      </div>
    </div>
  );
}
