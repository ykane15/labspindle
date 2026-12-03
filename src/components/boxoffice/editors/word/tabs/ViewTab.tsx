// =====================================================================
// BoxOffice Word Editor — View Tab (horizontal ribbon layout)
// =====================================================================

import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { LayoutTemplate, ListTree, Ruler, Grid3X3, ZoomIn, ZoomOut, Maximize } from 'lucide-react';

interface Props {
  editor: Editor | null;
  lang: 'en' | 'zh';
  viewMode: 'print' | 'web';
  setViewMode: (m: 'print' | 'web') => void;
  showOutline: boolean;
  setShowOutline: (v: boolean) => void;
  showRuler: boolean;
  setShowRuler: (v: boolean) => void;
  showGrid: boolean;
  setShowGrid: (v: boolean) => void;
  zoom: number;
  setZoom: (z: number) => void;
}

function RibbonGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 shrink-0">
      <div className="flex items-center gap-1 flex-wrap">{children}</div>
      <p className="text-[9px] font-semibold text-ink-400 uppercase tracking-wide text-center">{title}</p>
    </div>
  );
}

function Divider() {
  return <div className="w-px h-10 bg-[var(--border-color)] shrink-0 mx-1" />;
}

export function ViewTab({
  editor, lang, viewMode, setViewMode, showOutline, setShowOutline,
  showRuler, setShowRuler, showGrid, setShowGrid, zoom, setZoom,
}: Props) {
  const [zoomInput, setZoomInput] = useState('100');

  if (!editor) return null;

  const applyZoom = () => {
    const v = parseInt(zoomInput, 10);
    if (!Number.isNaN(v)) setZoom(Math.min(200, Math.max(25, v)));
  };

  return (
    <div className="px-2 py-1.5 flex items-start gap-1 overflow-x-auto">
      {/* View Mode */}
      <RibbonGroup title={lang === 'zh' ? '视图模式' : 'View Mode'}>
        <div className="flex rounded-md border border-[var(--border-color)] overflow-hidden">
          <button
            onClick={() => setViewMode('print')}
            className={`flex items-center gap-1 px-2 py-1 text-xs ${viewMode === 'print' ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'}`}
          >
            <LayoutTemplate className="w-3.5 h-3.5" /> {lang === 'zh' ? '打印' : 'Print'}
          </button>
          <button
            onClick={() => setViewMode('web')}
            className={`px-2 py-1 text-xs ${viewMode === 'web' ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'}`}
          >
            {lang === 'zh' ? 'Web' : 'Web'}
          </button>
        </div>
      </RibbonGroup>

      <Divider />

      {/* Show */}
      <RibbonGroup title={lang === 'zh' ? '显示' : 'Show'}>
        <button
          onClick={() => setShowOutline(!showOutline)}
          className={`flex items-center gap-1 px-2 py-1 rounded-md border text-xs ${showOutline ? 'bg-spindle-100 text-spindle-700 border-spindle-200' : 'border-[var(--border-color)] hover:bg-ink-100 text-ink-500'}`}
        >
          <ListTree className="w-3.5 h-3.5" /> {lang === 'zh' ? '导航' : 'Nav'}
        </button>
        <button
          onClick={() => setShowRuler(!showRuler)}
          className={`flex items-center gap-1 px-2 py-1 rounded-md border text-xs ${showRuler ? 'bg-spindle-100 text-spindle-700 border-spindle-200' : 'border-[var(--border-color)] hover:bg-ink-100 text-ink-500'}`}
        >
          <Ruler className="w-3.5 h-3.5" /> {lang === 'zh' ? '标尺' : 'Ruler'}
        </button>
        <button
          onClick={() => setShowGrid(!showGrid)}
          className={`flex items-center gap-1 px-2 py-1 rounded-md border text-xs ${showGrid ? 'bg-spindle-100 text-spindle-700 border-spindle-200' : 'border-[var(--border-color)] hover:bg-ink-100 text-ink-500'}`}
        >
          <Grid3X3 className="w-3.5 h-3.5" /> {lang === 'zh' ? '网格' : 'Grid'}
        </button>
      </RibbonGroup>

      <Divider />

      {/* Zoom */}
      <RibbonGroup title={lang === 'zh' ? '缩放' : 'Zoom'}>
        <button onClick={() => setZoom(100)} className="btn-secondary text-xs py-1 px-2">100%</button>
        <button onClick={() => setZoom(Math.min(200, zoom + 10))} className="btn-secondary text-xs py-1 px-2"><ZoomIn className="w-3.5 h-3.5" /></button>
        <button onClick={() => setZoom(Math.max(25, zoom - 10))} className="btn-secondary text-xs py-1 px-2"><ZoomOut className="w-3.5 h-3.5" /></button>
        <button onClick={() => setZoom(100)} className="btn-secondary text-xs py-1 px-2"><Maximize className="w-3.5 h-3.5" /></button>
        <div className="flex items-center gap-1">
          <input
            type="number"
            className="input w-14 text-xs py-1"
            value={zoomInput}
            onChange={(e) => setZoomInput(e.target.value)}
            onBlur={applyZoom}
            onKeyDown={(e) => e.key === 'Enter' && applyZoom()}
          />
          <span className="text-xs text-ink-400">%</span>
        </div>
      </RibbonGroup>
    </div>
  );
}
