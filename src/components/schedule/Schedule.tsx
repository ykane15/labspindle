import { useEffect, useState } from 'react';
import { useStore } from '@/stores';
import { Planner } from '@/components/planner/Planner';
import { Career } from '@/components/career/Career';
import { Meetings } from '@/components/meetings/Meetings';
import { CalendarDays, Target, Users } from 'lucide-react';

type ScheduleTab = 'planner' | 'meetings' | 'goals';

const TAB_KEY = 'labspindle_schedule_tab';

export function Schedule() {
  const lang = useStore((s) => s.settings.language);
  const [activeTab, setActiveTab] = useState<ScheduleTab>(() => {
    const saved = localStorage.getItem(TAB_KEY);
    if (saved === 'planner' || saved === 'meetings' || saved === 'goals') return saved;
    return 'planner';
  });

  useEffect(() => {
    localStorage.setItem(TAB_KEY, activeTab);
  }, [activeTab]);

  const tabs: { id: ScheduleTab; label: string; labelZh: string; icon: React.ElementType }[] = [
    { id: 'planner', label: 'Planner', labelZh: '计划', icon: CalendarDays },
    { id: 'meetings', label: 'Meetings', labelZh: '会议', icon: Users },
    { id: 'goals', label: 'Goals', labelZh: '目标', icon: Target },
  ];

  return (
    <div className="fade-in">
      <div className="flex items-center gap-3 mb-5">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
        >
          <CalendarDays className="w-5 h-5" />
        </div>
        <div>
          <h1 className="section-title">{lang === 'zh' ? '日程' : 'Schedule'}</h1>
          <p className="section-subtitle">
            {lang === 'zh'
              ? '计划、会议与目标，一站式管理。'
              : 'Planner, meetings, and goals — all in one place.'}
          </p>
        </div>
      </div>

      {/* Tab switcher */}
      <div
        className="flex p-1.5 mb-6 rounded-[var(--radius-lg)] gap-1.5 border"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)' }}
        role="tablist"
        aria-label={lang === 'zh' ? '日程工具' : 'Schedule tools'}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-[var(--radius-md)] text-sm font-semibold transition-all duration-150 min-w-0 border hover:-translate-y-0.5"
              style={{
                backgroundColor: isActive ? 'var(--bg-card)' : 'transparent',
                borderColor: isActive ? 'var(--primary)' : 'transparent',
                color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                boxShadow: isActive ? 'var(--shadow-card)' : 'none',
              }}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{lang === 'zh' ? tab.labelZh : tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div role="tabpanel" className="min-h-0">
        {activeTab === 'planner' && <Planner />}
        {activeTab === 'meetings' && <Meetings />}
        {activeTab === 'goals' && <Career />}
      </div>
    </div>
  );
}
