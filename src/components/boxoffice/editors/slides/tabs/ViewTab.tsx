// =====================================================================
// BoxOffice Slides — View tab
// =====================================================================

import { LayoutGrid, GalleryHorizontal, NotebookPen, Brush } from 'lucide-react';

export type SlideViewMode = 'normal' | 'sorter' | 'notes' | 'master';

interface Props {
  lang: 'en' | 'zh';
  mode: SlideViewMode;
  onChange: (mode: SlideViewMode) => void;
}

const MODES: { id: SlideViewMode; label: string; labelZh: string; icon: any }[] = [
  { id: 'normal', label: 'Normal', labelZh: '普通', icon: LayoutGrid },
  { id: 'sorter', label: 'Slide Sorter', labelZh: '幻灯片浏览', icon: GalleryHorizontal },
  { id: 'notes', label: 'Notes Page', labelZh: '备注页', icon: NotebookPen },
  { id: 'master', label: 'Master Slide', labelZh: '母版', icon: Brush },
];

export function ViewTab({ lang, mode, onChange }: Props) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-[var(--bg-page)]">
      {MODES.map((m) => {
        const Icon = m.icon;
        return (
          <button
            key={m.id}
            onClick={() => onChange(m.id)}
            className={`flex items-center gap-2 px-3 py-2 rounded text-xs border transition-colors ${
              mode === m.id ? 'border-[var(--primary)] bg-spindle-50 text-spindle-700' : 'border-[var(--border-color)] hover:border-spindle-300'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {lang === 'zh' ? m.labelZh : m.label}
          </button>
        );
      })}
    </div>
  );
}
