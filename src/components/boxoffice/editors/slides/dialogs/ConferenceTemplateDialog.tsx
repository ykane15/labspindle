// =====================================================================
// BoxOffice Slides — Conference template dialog
// =====================================================================

import { X } from 'lucide-react';
import type { SlidesData, SlideSize } from '../types';
import { defaultMasterSlide } from '../utils';

interface Props {
  lang: 'en' | 'zh';
  onApply: (data: Partial<SlidesData>) => void;
  onClose: () => void;
}

interface Template {
  id: string;
  name: string;
  nameZh: string;
  theme: string;
  size: SlideSize;
  master: ReturnType<typeof defaultMasterSlide>;
}

const TEMPLATES: Template[] = [
  {
    id: 'acs',
    name: 'ACS Spring Meeting',
    nameZh: 'ACS 春季会议',
    theme: 'acs',
    size: { w: 960, h: 540, ratio: '16:9' },
    master: { ...defaultMasterSlide(), bg: '#ffffff', titleColor: '#003366', bodyColor: '#1e293b', footer: 'ACS Presentation' },
  },
  {
    id: 'aps',
    name: 'APS March Meeting',
    nameZh: 'APS 三月会议',
    theme: 'aps',
    size: { w: 960, h: 540, ratio: '16:9' },
    master: { ...defaultMasterSlide(), bg: '#ffffff', titleColor: '#1e3a8a', bodyColor: '#334155', footer: 'APS Presentation' },
  },
  {
    id: 'embo',
    name: 'EMBO Workshop',
    nameZh: 'EMBO 研讨会',
    theme: 'embo',
    size: { w: 960, h: 540, ratio: '16:9' },
    master: { ...defaultMasterSlide(), bg: '#f8fafc', titleColor: '#0f172a', bodyColor: '#475569', footer: 'EMBO Workshop' },
  },
  {
    id: 'nature',
    name: 'Nature Conference',
    nameZh: 'Nature 会议',
    theme: 'nature',
    size: { w: 960, h: 540, ratio: '16:9' },
    master: { ...defaultMasterSlide(), bg: '#ffffff', titleColor: '#b91c1c', bodyColor: '#1f2937', footer: 'Nature Conference' },
  },
  {
    id: 'labspindle',
    name: 'LabSpindle Default',
    nameZh: 'LabSpindle 默认',
    theme: 'default',
    size: { w: 960, h: 540, ratio: '16:9' },
    master: defaultMasterSlide(),
  },
];

export function ConferenceTemplateDialog({ lang, onApply, onClose }: Props) {
  const t = {
    title: lang === 'zh' ? '会议模板' : 'Conference Templates',
    apply: lang === 'zh' ? '应用' : 'Apply',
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
        <div className="grid grid-cols-2 gap-3">
          {TEMPLATES.map((tmpl) => (
            <div
              key={tmpl.id}
              className="card p-4 cursor-pointer hover:border-spindle-400 transition-colors"
              onClick={() => {
                onApply({ theme: tmpl.theme, slideSize: tmpl.size, masterSlide: tmpl.master });
                onClose();
              }}
            >
              <div
                className="h-20 rounded border border-[var(--border-color)] mb-3 flex items-center justify-center text-sm font-semibold"
                style={{ backgroundColor: tmpl.master.bg, color: tmpl.master.titleColor }}
              >
                {lang === 'zh' ? tmpl.nameZh : tmpl.name}
              </div>
              <p className="text-xs text-ink-500">{tmpl.size.ratio} • {tmpl.master.footer}</p>
            </div>
          ))}
        </div>
        <div className="flex justify-end mt-5">
          <button onClick={onClose} className="btn-ghost text-xs">{t.cancel}</button>
        </div>
      </div>
    </div>
  );
}
