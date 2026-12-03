// =====================================================================
// BoxOffice Word Editor — Layout Tab (horizontal ribbon layout)
// =====================================================================

import type { Editor } from '@tiptap/react';
import type { LayoutConfig } from '../presets/journalFormats';

interface Props {
  editor: Editor | null;
  lang: 'en' | 'zh';
  layoutConfig: LayoutConfig;
  setLayoutConfig: (cfg: LayoutConfig | ((prev: LayoutConfig) => LayoutConfig)) => void;
}

const MARGIN_PRESETS = [
  { key: 'normal', label: 'Normal', labelZh: '普通', top: 1440, bottom: 1440, left: 1440, right: 1440 },
  { key: 'narrow', label: 'Narrow', labelZh: '窄', top: 720, bottom: 720, left: 720, right: 720 },
  { key: 'moderate', label: 'Moderate', labelZh: '中等', top: 1008, bottom: 1008, left: 1008, right: 1008 },
  { key: 'wide', label: 'Wide', labelZh: '宽', top: 1440, bottom: 1440, left: 2880, right: 2880 },
];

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

export function LayoutTab({ lang, layoutConfig, setLayoutConfig }: Props) {
  const inch = 1440;
  const toIn = (twips: number) => (twips / inch).toFixed(2);
  const fromIn = (val: string) => Math.round(parseFloat(val) * inch);

  const applyMarginPreset = (key: string) => {
    const p = MARGIN_PRESETS.find((m) => m.key === key);
    if (!p) return;
    setLayoutConfig((prev) => ({ ...prev, marginTop: p.top, marginBottom: p.bottom, marginLeft: p.left, marginRight: p.right }));
  };

  const updateMargin = (key: keyof LayoutConfig, val: string) => {
    const v = fromIn(val);
    if (Number.isNaN(v)) return;
    setLayoutConfig((prev) => ({ ...prev, [key]: v }));
  };

  return (
    <div className="px-2 py-1.5 flex items-start gap-1 overflow-x-auto">
      {/* Page Setup */}
      <RibbonGroup title={lang === 'zh' ? '页面设置' : 'Page Setup'}>
        <select
          className="select w-24 text-xs"
          value={layoutConfig.pageSize}
          onChange={(e) => setLayoutConfig((prev) => ({ ...prev, pageSize: e.target.value as any }))}
        >
          <option value="a4">A4</option>
          <option value="letter">Letter</option>
          <option value="legal">Legal</option>
        </select>
        <div className="flex rounded-md border border-[var(--border-color)] overflow-hidden">
          <button
            onClick={() => setLayoutConfig((prev) => ({ ...prev, orientation: 'portrait' }))}
            className={`px-2 py-1 text-xs ${layoutConfig.orientation === 'portrait' ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'}`}
          >
            {lang === 'zh' ? '纵向' : 'Portrait'}
          </button>
          <button
            onClick={() => setLayoutConfig((prev) => ({ ...prev, orientation: 'landscape' }))}
            className={`px-2 py-1 text-xs ${layoutConfig.orientation === 'landscape' ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'}`}
          >
            {lang === 'zh' ? '横向' : 'Landscape'}
          </button>
        </div>
      </RibbonGroup>

      <Divider />

      {/* Columns */}
      <RibbonGroup title={lang === 'zh' ? '栏数' : 'Columns'}>
        <div className="flex rounded-md border border-[var(--border-color)] overflow-hidden">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              onClick={() => setLayoutConfig((prev) => ({ ...prev, columns: n as any }))}
              className={`px-3 py-1 text-xs ${layoutConfig.columns === n ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'}`}
            >
              {n}
            </button>
          ))}
        </div>
      </RibbonGroup>

      <Divider />

      {/* Margins */}
      <RibbonGroup title={lang === 'zh' ? '页边距' : 'Margins'}>
        <div className="flex flex-wrap gap-1">
          {MARGIN_PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => applyMarginPreset(p.key)}
              className="text-xs px-2 py-1 rounded border border-[var(--border-color)] hover:border-spindle-400 hover:text-spindle-600"
            >
              {lang === 'zh' ? p.labelZh : p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {(['marginTop', 'marginBottom', 'marginLeft', 'marginRight'] as const).map((key) => (
            <div key={key} className="flex items-center gap-1">
              <span className="text-[10px] text-ink-500 w-6">{key.replace('margin', '').slice(0, 1)}</span>
              <input
                type="number"
                step={0.1}
                className="input w-14 text-xs py-1"
                value={toIn(layoutConfig[key])}
                onChange={(e) => updateMargin(key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </RibbonGroup>

      <Divider />

      {/* Options */}
      <RibbonGroup title={lang === 'zh' ? '选项' : 'Options'}>
        <label className="flex items-center gap-1 text-xs text-ink-600">
          <input type="checkbox" checked={layoutConfig.lineNumbers} onChange={(e) => setLayoutConfig((prev) => ({ ...prev, lineNumbers: e.target.checked }))} className="accent-spindle-600" />
          {lang === 'zh' ? '行号' : 'Line #'}
        </label>
        <label className="flex items-center gap-1 text-xs text-ink-600">
          <input type="checkbox" checked={layoutConfig.hyphenation} onChange={(e) => setLayoutConfig((prev) => ({ ...prev, hyphenation: e.target.checked }))} className="accent-spindle-600" />
          {lang === 'zh' ? '断字' : 'Hyphen'}
        </label>
      </RibbonGroup>
    </div>
  );
}
