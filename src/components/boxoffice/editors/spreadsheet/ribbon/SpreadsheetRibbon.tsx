// =====================================================================
// Spreadsheet ribbon tab bar
// =====================================================================

import { Home, PlusSquare, Layout, FunctionSquare, Database, MessageSquare, Eye } from 'lucide-react';

export type RibbonTab = 'home' | 'insert' | 'pageLayout' | 'formulas' | 'data' | 'review' | 'view';

interface SpreadsheetRibbonProps {
  activeTab: RibbonTab;
  setActiveTab: (tab: RibbonTab) => void;
  lang: 'en' | 'zh';
}

const TABS: { id: RibbonTab; label: string; labelZh: string; icon: any }[] = [
  { id: 'home', label: 'Home', labelZh: '开始', icon: Home },
  { id: 'insert', label: 'Insert', labelZh: '插入', icon: PlusSquare },
  { id: 'pageLayout', label: 'Page Layout', labelZh: '页面布局', icon: Layout },
  { id: 'formulas', label: 'Formulas', labelZh: '公式', icon: FunctionSquare },
  { id: 'data', label: 'Data', labelZh: '数据', icon: Database },
  { id: 'review', label: 'Review', labelZh: '审阅', icon: MessageSquare },
  { id: 'view', label: 'View', labelZh: '视图', icon: Eye },
];

export function SpreadsheetRibbon({ activeTab, setActiveTab, lang }: SpreadsheetRibbonProps) {
  return (
    <div className="spreadsheet-ribbon flex items-center gap-1 px-2 border-b border-[var(--border-color)] shrink-0">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors ${
              isActive
                ? 'text-[var(--primary)] border-b-2 border-[var(--primary)] bg-[var(--primary-soft)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {lang === 'zh' ? tab.labelZh : tab.label}
          </button>
        );
      })}
    </div>
  );
}
