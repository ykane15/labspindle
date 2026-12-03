// =====================================================================
// BoxOffice Slides — Insert tab
// =====================================================================

import { useRef, useState } from 'react';
import {
  Image, Table, ChartSpline, Sigma, Type, Square, Circle,
  Minus, ArrowRight, Workflow, Network, RefreshCw, Award, ClipboardPaste,
} from 'lucide-react';


interface Props {
  lang: 'en' | 'zh';
  onAddImageFile: (file: File) => void;
  onAddImageUrl: (url: string) => void;
  onInsertTable: (rows: number, cols: number) => void;
  onInsertChart: () => void;
  onInsertEquation: () => void;
  onAddTextBox: () => void;
  onAddShape: (type: 'rect' | 'circle' | 'line' | 'arrow') => void;
  onInsertSmartArt: (type: 'hierarchy' | 'cycle' | 'process') => void;
  onOpenConferenceTemplate: () => void;
  onPasteChart: () => void;
}

function ToolBtn({ onClick, title, children }: {
  onClick?: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="flex flex-col items-center justify-center gap-1 p-2 rounded hover:bg-ink-100 text-ink-500 text-[10px] min-w-[64px]"
    >
      {children}
    </button>
  );
}

export function InsertTab(props: Props) {
  const {
    lang, onAddImageFile, onAddImageUrl, onInsertTable, onInsertChart,
    onInsertEquation, onAddTextBox, onAddShape, onInsertSmartArt, onOpenConferenceTemplate,
    onPasteChart,
  } = props;

  const [imgUrl, setImgUrl] = useState('https://');
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const fileRef = useRef<HTMLInputElement>(null);

  const t = {
    image: lang === 'zh' ? '图片' : 'Image',
    table: lang === 'zh' ? '表格' : 'Table',
    chart: lang === 'zh' ? '图表' : 'Chart',
    equation: lang === 'zh' ? '公式' : 'Equation',
    text: lang === 'zh' ? '文本框' : 'Text Box',
    shapes: lang === 'zh' ? '形状' : 'Shapes',
    smartart: lang === 'zh' ? 'SmartArt' : 'SmartArt',
    templates: lang === 'zh' ? '模板' : 'Templates',
    upload: lang === 'zh' ? '上传' : 'Upload',
    url: lang === 'zh' ? '链接' : 'URL',
    rows: lang === 'zh' ? '行' : 'Rows',
    cols: lang === 'zh' ? '列' : 'Cols',
    hierarchy: lang === 'zh' ? '层级' : 'Hierarchy',
    cycle: lang === 'zh' ? '循环' : 'Cycle',
    process: lang === 'zh' ? '流程' : 'Process',
    conference: lang === 'zh' ? '会议模板' : 'Conference',
    pasteChart: lang === 'zh' ? '粘贴图表' : 'Paste Chart',
  };

  return (
    <div className="flex items-start gap-4 px-3 py-2 bg-[var(--bg-page)] overflow-x-auto">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onAddImageFile(f); if (fileRef.current) fileRef.current.value = ''; }}
      />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.image}</span>
        <div className="flex gap-1">
          <ToolBtn title={t.upload} onClick={() => fileRef.current?.click()}>
            <Image className="w-4 h-4" /> {t.upload}
          </ToolBtn>
          <div className="flex flex-col gap-1">
            <input
              className="input text-[10px] py-1 px-1.5 w-28"
              value={imgUrl}
              onChange={(e) => setImgUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') onAddImageUrl(imgUrl); }}
            />
            <button onClick={() => onAddImageUrl(imgUrl)} className="btn-secondary text-[10px] py-1">{t.url}</button>
          </div>
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.table}</span>
        <div className="flex items-center gap-1">
          <input type="number" min={1} max={20} value={tableRows} onChange={(e) => setTableRows(parseInt(e.target.value, 10) || 1)} className="w-12 input text-xs py-1 px-1" />
          <span className="text-xs text-ink-400">×</span>
          <input type="number" min={1} max={20} value={tableCols} onChange={(e) => setTableCols(parseInt(e.target.value, 10) || 1)} className="w-12 input text-xs py-1 px-1" />
          <button onClick={() => onInsertTable(tableRows, tableCols)} className="btn-secondary text-[10px] py-1 px-2"><Table className="w-3.5 h-3.5" /></button>
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">Charts & Equations</span>
        <div className="flex gap-1">
          <ToolBtn title={t.chart} onClick={onInsertChart}><ChartSpline className="w-4 h-4" /> {t.chart}</ToolBtn>
          <ToolBtn title={t.pasteChart} onClick={onPasteChart}><ClipboardPaste className="w-4 h-4" /> {t.pasteChart}</ToolBtn>
          <ToolBtn title={t.equation} onClick={onInsertEquation}><Sigma className="w-4 h-4" /> {t.equation}</ToolBtn>
          <ToolBtn title={t.text} onClick={onAddTextBox}><Type className="w-4 h-4" /> {t.text}</ToolBtn>
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.shapes}</span>
        <div className="flex gap-1">
          <ToolBtn title="Rectangle" onClick={() => onAddShape('rect')}><Square className="w-4 h-4" /></ToolBtn>
          <ToolBtn title="Ellipse" onClick={() => onAddShape('circle')}><Circle className="w-4 h-4" /></ToolBtn>
          <ToolBtn title="Line" onClick={() => onAddShape('line')}><Minus className="w-4 h-4" /></ToolBtn>
          <ToolBtn title="Arrow" onClick={() => onAddShape('arrow')}><ArrowRight className="w-4 h-4" /></ToolBtn>
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.smartart}</span>
        <div className="flex gap-1">
          <ToolBtn title={t.hierarchy} onClick={() => onInsertSmartArt('hierarchy')}><Network className="w-4 h-4" /> {t.hierarchy}</ToolBtn>
          <ToolBtn title={t.cycle} onClick={() => onInsertSmartArt('cycle')}><RefreshCw className="w-4 h-4" /> {t.cycle}</ToolBtn>
          <ToolBtn title={t.process} onClick={() => onInsertSmartArt('process')}><Workflow className="w-4 h-4" /> {t.process}</ToolBtn>
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.templates}</span>
        <div className="flex gap-1">
          <ToolBtn title={t.conference} onClick={onOpenConferenceTemplate}><Award className="w-4 h-4" /> {t.conference}</ToolBtn>
        </div>
      </div>
    </div>
  );
}
