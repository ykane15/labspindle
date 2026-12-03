// =====================================================================
// BoxOffice Slides — Master Slide dialog
// =====================================================================

import { X } from 'lucide-react';
import type { MasterSlide } from '../types';

interface Props {
  master: MasterSlide;
  lang: 'en' | 'zh';
  onChange: (m: MasterSlide) => void;
  onClose: () => void;
}

export function MasterSlideDialog({ master, lang, onChange, onClose }: Props) {
  const t = {
    title: lang === 'zh' ? '编辑母版幻灯片' : 'Edit Master Slide',
    bg: lang === 'zh' ? '背景颜色' : 'Background',
    titleColor: lang === 'zh' ? '标题颜色' : 'Title color',
    bodyColor: lang === 'zh' ? '正文颜色' : 'Body color',
    font: lang === 'zh' ? '字体' : 'Font family',
    footer: lang === 'zh' ? '页脚文本' : 'Footer text',
    logo: lang === 'zh' ? 'Logo URL' : 'Logo URL',
    close: lang === 'zh' ? '关闭' : 'Close',
  };

  const patch = (p: Partial<MasterSlide>) => onChange({ ...master, ...p });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-md p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">{t.title}</h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="label">{t.bg}</label>
            <input type="color" value={master.bg} onChange={(e) => patch({ bg: e.target.value })} className="w-12 h-10 p-0 border-0 rounded" />
          </div>
          <div>
            <label className="label">{t.titleColor}</label>
            <input type="color" value={master.titleColor} onChange={(e) => patch({ titleColor: e.target.value })} className="w-12 h-10 p-0 border-0 rounded" />
          </div>
          <div>
            <label className="label">{t.bodyColor}</label>
            <input type="color" value={master.bodyColor} onChange={(e) => patch({ bodyColor: e.target.value })} className="w-12 h-10 p-0 border-0 rounded" />
          </div>
          <div>
            <label className="label">{t.font}</label>
            <input className="input" value={master.fontFamily} onChange={(e) => patch({ fontFamily: e.target.value })} />
          </div>
          <div>
            <label className="label">{t.footer}</label>
            <input className="input" value={master.footer} onChange={(e) => patch({ footer: e.target.value })} />
          </div>
          <div>
            <label className="label">{t.logo}</label>
            <input className="input" value={master.logo || ''} onChange={(e) => patch({ logo: e.target.value || undefined })} />
          </div>
        </div>
        <div className="flex justify-end mt-5">
          <button onClick={onClose} className="btn-primary text-xs">{t.close}</button>
        </div>
      </div>
    </div>
  );
}
