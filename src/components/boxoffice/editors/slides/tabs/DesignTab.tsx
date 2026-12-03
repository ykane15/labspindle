// =====================================================================
// BoxOffice Slides — Design tab
// =====================================================================

import { Monitor, Layout } from 'lucide-react';
import type { SlideSize } from '../types';

interface Props {
  lang: 'en' | 'zh';
  theme: string;
  slideSize: SlideSize;
  onChangeTheme: (theme: string) => void;
  onChangeSlideSize: (size: SlideSize) => void;
  onChangeBackground: (bg: string) => void;
  onOpenMasterSlideDialog: () => void;
}

const THEMES = [
  { id: 'default', name: 'LabSpindle', nameZh: 'LabSpindle' },
  { id: 'light', name: 'Clean Light', nameZh: '浅色' },
  { id: 'dark', name: 'Dark', nameZh: '深色' },
  { id: 'blue', name: 'Ocean Blue', nameZh: '海洋蓝' },
  { id: 'green', name: 'Forest Green', nameZh: '森林绿' },
  { id: 'purple', name: 'Royal Purple', nameZh: '贵族紫' },
  { id: 'warm', name: 'Warm', nameZh: '暖色' },
];

const GRADIENTS = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
  'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
  'linear-gradient(135deg, #d299c2 0%, #fef9d7 100%)',
  'linear-gradient(135deg, #89f7fe 0%, #66a6ff 100%)',
];

export function DesignTab(props: Props) {
  const { lang, theme, slideSize, onChangeTheme, onChangeSlideSize, onChangeBackground, onOpenMasterSlideDialog } = props;

  const t = {
    theme: lang === 'zh' ? '主题' : 'Theme',
    size: lang === 'zh' ? '幻灯片大小' : 'Slide Size',
    bg: lang === 'zh' ? '背景' : 'Background',
    master: lang === 'zh' ? '编辑母版' : 'Edit Master',
    standard: lang === 'zh' ? '标准 (4:3)' : 'Standard (4:3)',
    widescreen: lang === 'zh' ? '宽屏 (16:9)' : 'Widescreen (16:9)',
    custom: lang === 'zh' ? '自定义' : 'Custom',
  };

  return (
    <div className="flex items-start gap-4 px-3 py-2 bg-[var(--bg-page)] overflow-x-auto">
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.theme}</span>
        <div className="flex gap-2">
          {THEMES.map((tm) => (
            <button
              key={tm.id}
              onClick={() => onChangeTheme(tm.id)}
              className={`px-3 py-1.5 rounded text-xs border transition-colors ${
                theme === tm.id ? 'border-[var(--primary)] bg-spindle-50 text-spindle-700' : 'border-[var(--border-color)] hover:border-spindle-300'
              }`}
            >
              {lang === 'zh' ? tm.nameZh : tm.name}
            </button>
          ))}
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.size}</span>
        <div className="flex gap-2 items-center">
          <button
            onClick={() => onChangeSlideSize({ w: 720, h: 540, ratio: '4:3' })}
            className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs border ${slideSize.ratio === '4:3' ? 'border-[var(--primary)] bg-spindle-50' : 'border-[var(--border-color)]'}`}
          >
            <Monitor className="w-3.5 h-3.5" /> {t.standard}
          </button>
          <button
            onClick={() => onChangeSlideSize({ w: 960, h: 540, ratio: '16:9' })}
            className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs border ${slideSize.ratio === '16:9' ? 'border-[var(--primary)] bg-spindle-50' : 'border-[var(--border-color)]'}`}
          >
            <Monitor className="w-3.5 h-3.5" /> {t.widescreen}
          </button>
          <div className="flex items-center gap-1">
            <input
              type="number"
              value={slideSize.w}
              onChange={(e) => onChangeSlideSize({ ...slideSize, w: parseInt(e.target.value, 10) || 960, ratio: 'custom' })}
              className="w-16 input text-xs py-1 px-1"
            />
            <span className="text-xs text-ink-400">×</span>
            <input
              type="number"
              value={slideSize.h}
              onChange={(e) => onChangeSlideSize({ ...slideSize, h: parseInt(e.target.value, 10) || 540, ratio: 'custom' })}
              className="w-16 input text-xs py-1 px-1"
            />
          </div>
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.bg}</span>
        <div className="flex gap-2 items-center">
          <input
            type="color"
            className="w-8 h-8 p-0 border-0 rounded overflow-hidden"
            onChange={(e) => onChangeBackground(e.target.value)}
            title="Solid color"
          />
          {GRADIENTS.map((g, i) => (
            <button
              key={i}
              onClick={() => onChangeBackground(g)}
              className="w-8 h-8 rounded border border-[var(--border-color)]"
              style={{ background: g }}
            />
          ))}
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">Master</span>
        <button onClick={onOpenMasterSlideDialog} className="btn-secondary text-xs py-1.5 px-2.5">
          <Layout className="w-3.5 h-3.5" /> {t.master}
        </button>
      </div>
    </div>
  );
}
