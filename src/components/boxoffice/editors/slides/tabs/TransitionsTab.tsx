// =====================================================================
// BoxOffice Slides — Transitions tab
// =====================================================================

import type { Transition } from '../types';

const TYPES: { id: Transition['type']; label: string; labelZh: string }[] = [
  { id: 'none', label: 'None', labelZh: '无' },
  { id: 'fade', label: 'Fade', labelZh: '淡入' },
  { id: 'push', label: 'Push', labelZh: '推进' },
  { id: 'wipe', label: 'Wipe', labelZh: '擦除' },
  { id: 'split', label: 'Split', labelZh: ' split' },
  { id: 'reveal', label: 'Reveal', labelZh: '揭开' },
  { id: 'cover', label: 'Cover', labelZh: '覆盖' },
];

interface Props {
  lang: 'en' | 'zh';
  transition: Transition;
  onChange: (t: Transition) => void;
  onApplyToAll: () => void;
}

export function TransitionsTab({ lang, transition, onChange, onApplyToAll }: Props) {
  const t = {
    title: lang === 'zh' ? '切换效果' : 'Transitions',
    duration: lang === 'zh' ? '持续时间 (秒)' : 'Duration (s)',
    applyAll: lang === 'zh' ? '全部应用' : 'Apply to All',
  };

  return (
    <div className="flex flex-col gap-3 px-3 py-2 bg-[var(--bg-page)]">
      <div className="flex gap-2 flex-wrap">
        {TYPES.map((tp) => (
          <button
            key={tp.id}
            onClick={() => onChange({ ...transition, type: tp.id })}
            className={`px-3 py-2 rounded text-xs border transition-colors ${
              transition.type === tp.id ? 'border-[var(--primary)] bg-spindle-50 text-spindle-700' : 'border-[var(--border-color)] hover:border-spindle-300'
            }`}
          >
            {lang === 'zh' ? tp.labelZh : tp.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <label className="text-xs text-ink-500">{t.duration}</label>
        <input
          type="number"
          step={0.1}
          min={0}
          max={5}
          value={transition.duration}
          onChange={(e) => onChange({ ...transition, duration: parseFloat(e.target.value) || 0.5 })}
          className="w-20 input text-xs py-1 px-2"
        />
        <button onClick={onApplyToAll} className="btn-secondary text-xs py-1.5 px-3">
          {t.applyAll}
        </button>
      </div>
    </div>
  );
}
