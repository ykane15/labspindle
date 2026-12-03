// =====================================================================
// BoxOffice Slides — Ribbon tab bar
// =====================================================================

export type RibbonTab = 'home' | 'insert' | 'design' | 'transitions' | 'animations' | 'view' | 'references' | 'labspindle';

const TABS: { id: RibbonTab; label: string; labelZh: string }[] = [
  { id: 'home', label: 'Home', labelZh: '开始' },
  { id: 'insert', label: 'Insert', labelZh: '插入' },
  { id: 'design', label: 'Design', labelZh: '设计' },
  { id: 'transitions', label: 'Transitions', labelZh: '切换' },
  { id: 'animations', label: 'Animations', labelZh: '动画' },
  { id: 'view', label: 'View', labelZh: '视图' },
  { id: 'references', label: 'References', labelZh: '参考文献' },
  { id: 'labspindle', label: 'LabSpindle', labelZh: 'LabSpindle' },
];

interface Props {
  active: RibbonTab;
  lang: 'en' | 'zh';
  onChange: (tab: RibbonTab) => void;
}

export function SlidesRibbon({ active, lang, onChange }: Props) {
  return (
    <div className="flex items-center border-b border-[var(--border-color)] bg-[var(--bg-card)]">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`px-3 py-1.5 text-xs font-semibold transition-colors border-b-2 ${
            active === tab.id
              ? 'border-[var(--primary)] text-[var(--primary)]'
              : 'border-transparent text-ink-500 hover:text-ink-700'
          }`}
        >
          {lang === 'zh' ? tab.labelZh : tab.label}
        </button>
      ))}
    </div>
  );
}
