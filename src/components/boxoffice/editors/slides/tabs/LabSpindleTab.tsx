// =====================================================================
// BoxOffice Slides — LabSpindle Tab
// =====================================================================

import { Award } from 'lucide-react';

interface Props {
  lang: 'en' | 'zh';
  onOpenConferenceTemplate: () => void;
}

export function LabSpindleTab({ lang, onOpenConferenceTemplate }: Props) {
  return (
    <div className="flex items-start gap-4 px-3 py-2 bg-[var(--bg-page)]">
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">
          {lang === 'zh' ? '会议模板' : 'Conference Templates'}
        </span>
        <button onClick={onOpenConferenceTemplate} className="btn-secondary text-xs py-1.5 px-3">
          <Award className="w-3.5 h-3.5" /> {lang === 'zh' ? '会议模板' : 'Conference Templates'}
        </button>
      </div>
    </div>
  );
}
