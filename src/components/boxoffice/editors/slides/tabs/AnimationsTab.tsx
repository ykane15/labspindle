// =====================================================================
// BoxOffice Slides — Animations tab
// =====================================================================

import type { Animation, SlideElement } from '../types';

const TYPES: { id: Animation['type']; label: string; labelZh: string }[] = [
  { id: 'appear', label: 'Appear', labelZh: '出现' },
  { id: 'fade', label: 'Fade', labelZh: '淡入' },
  { id: 'flyIn', label: 'Fly In', labelZh: '飞入' },
  { id: 'zoom', label: 'Zoom', labelZh: '缩放' },
  { id: 'wipe', label: 'Wipe', labelZh: '擦除' },
];

const TRIGGERS: { id: Animation['trigger']; label: string; labelZh: string }[] = [
  { id: 'onClick', label: 'On Click', labelZh: '单击时' },
  { id: 'withPrevious', label: 'With Previous', labelZh: '与上一动画同时' },
  { id: 'afterPrevious', label: 'After Previous', labelZh: '上一动画之后' },
];

interface Props {
  lang: 'en' | 'zh';
  selectedEl?: SlideElement;
  animatedElements: { id: string; text: string; animation: Animation }[];
  animation: Animation;
  onAnimationChange: (a: Animation) => void;
  onApplyToSelected: () => void;
}

export function AnimationsTab({ lang, selectedEl, animatedElements, animation, onAnimationChange, onApplyToSelected }: Props) {
  const t = {
    type: lang === 'zh' ? '动画类型' : 'Animation',
    trigger: lang === 'zh' ? '触发方式' : 'Trigger',
    duration: lang === 'zh' ? '持续时间 (秒)' : 'Duration (s)',
    delay: lang === 'zh' ? '延迟 (秒)' : 'Delay (s)',
    order: lang === 'zh' ? '顺序' : 'Order',
    apply: lang === 'zh' ? '应用' : 'Apply',
    pane: lang === 'zh' ? '动画窗格' : 'Animation Pane',
    none: lang === 'zh' ? '无动画' : 'No animations',
  };

  return (
    <div className="flex items-start gap-4 px-3 py-2 bg-[var(--bg-page)] overflow-x-auto">
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.type}</span>
        <div className="flex gap-2 flex-wrap">
          {TYPES.map((tp) => (
            <button
              key={tp.id}
              onClick={() => onAnimationChange({ ...animation, type: tp.id })}
              className={`px-3 py-1.5 rounded text-xs border transition-colors ${
                animation.type === tp.id ? 'border-[var(--primary)] bg-spindle-50 text-spindle-700' : 'border-[var(--border-color)] hover:border-spindle-300'
              }`}
            >
              {lang === 'zh' ? tp.labelZh : tp.label}
            </button>
          ))}
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.trigger}</span>
        <select
          className="select text-xs py-1 px-2"
          value={animation.trigger}
          onChange={(e) => onAnimationChange({ ...animation, trigger: e.target.value as Animation['trigger'] })}
        >
          {TRIGGERS.map((tr) => (
            <option key={tr.id} value={tr.id}>{lang === 'zh' ? tr.labelZh : tr.label}</option>
          ))}
        </select>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">Timing</span>
        <div className="flex gap-2 items-center">
          <label className="text-[10px] text-ink-400">{t.duration}</label>
          <input
            type="number"
            step={0.1}
            min={0}
            value={animation.duration}
            onChange={(e) => onAnimationChange({ ...animation, duration: parseFloat(e.target.value) || 0.5 })}
            className="w-14 input text-xs py-1 px-1"
          />
          <label className="text-[10px] text-ink-400">{t.delay}</label>
          <input
            type="number"
            step={0.1}
            min={0}
            value={animation.delay}
            onChange={(e) => onAnimationChange({ ...animation, delay: parseFloat(e.target.value) || 0 })}
            className="w-14 input text-xs py-1 px-1"
          />
          <label className="text-[10px] text-ink-400">{t.order}</label>
          <input
            type="number"
            min={1}
            value={animation.order}
            onChange={(e) => onAnimationChange({ ...animation, order: parseInt(e.target.value, 10) || 1 })}
            className="w-14 input text-xs py-1 px-1"
          />
        </div>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">Action</span>
        <button
          onClick={onApplyToSelected}
          disabled={!selectedEl}
          className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-50"
        >
          {t.apply}
        </button>
      </div>
      <div className="w-px h-14 bg-ink-200" />
      <div className="flex flex-col gap-1 min-w-[160px]">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.pane}</span>
        <div className="text-xs text-ink-500 max-h-16 overflow-y-auto border border-[var(--border-color)] rounded p-1 bg-[var(--bg-card)]">
          {animatedElements.length === 0 ? (
            <span className="text-ink-400 italic">{t.none}</span>
          ) : (
            <ol className="list-decimal pl-4 space-y-0.5">
              {animatedElements.map((ae) => (
                <li key={ae.id}>{ae.text}</li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
