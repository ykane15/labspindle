import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useStore } from '@/stores';
import {
  LayoutDashboard, FolderKanban, CalendarDays, Map, Clock, BookOpen,
  FlaskConical, Settings, Menu, Database, Download, Upload,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { exportDB, importDB } from '@/db';
import { downloadBinary } from '@/lib/utils';

const NAV = [
  { path: '/', label: 'Dashboard', labelZh: '仪表盘', icon: LayoutDashboard },
  { path: '/projects', label: 'Projects', labelZh: '项目', icon: FolderKanban },
  { path: '/meetings', label: 'Meetings', labelZh: '会议', icon: CalendarDays },
  { path: '/planner', label: 'Planner', labelZh: '计划', icon: Clock },
  { path: '/career', label: 'Career', labelZh: '职业', icon: Map },
  { path: '/literature', label: 'Literature', labelZh: '文献', icon: BookOpen },
  { path: '/protocols', label: 'Protocols', labelZh: '协议', icon: FlaskConical },
  { path: '/settings', label: 'Settings', labelZh: '设置', icon: Settings },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const sidebarOpen = useStore((s) => s.sidebarOpen);
  const setSidebarOpen = useStore((s) => s.setSidebarOpen);
  const sidebarCollapsed = useStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useStore((s) => s.setSidebarCollapsed);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;
  const [showDataMenu, setShowDataMenu] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const handleExport = () => {
    const data = exportDB();
    downloadBinary(data, `labspindle-backup-${new Date().toISOString().slice(0, 10)}.db`);
    setShowDataMenu(false);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const arrayBuffer = await file.arrayBuffer();
    await importDB(new Uint8Array(arrayBuffer));
    window.location.reload();
  };

  const sidebarWidth = sidebarCollapsed ? 'w-[64px]' : 'w-[230px]';

  return (
    <div className="min-h-screen flex bg-[var(--bg-page)]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-slate-950/30 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 h-screen ${sidebarWidth} flex flex-col shrink-0 transition-all duration-200 md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ backgroundColor: 'var(--bg-sidebar)' }}
      >
        {/* Logo + Collapse toggle */}
        <div className={`flex items-center ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-5'} pt-5 pb-4`}>
          {!sidebarCollapsed && (
            <div>
              <h1 className="text-[19px] font-bold text-white tracking-tight leading-none">LabSpindle</h1>
              <p className="text-[12px] text-white/40 mt-1 font-medium">
                {lang === 'zh' ? '学术研究项目管理' : 'Research PM'}
              </p>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 rounded-md hover:bg-white/10 text-white/60 hover:text-white transition-colors"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 py-2 space-y-1 overflow-y-auto">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            const label = lang === 'zh' ? item.labelZh : item.label;
            return (
              <button
                key={item.path}
                onClick={() => { navigate(item.path); setSidebarOpen(false); }}
                title={sidebarCollapsed ? label : undefined}
                className={`w-full flex items-center rounded-lg transition-colors text-left ${
                  sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'
                } ${
                  active
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-[20px] h-[20px] shrink-0" strokeWidth={active ? 2.5 : 2} />
                {!sidebarCollapsed && (
                  <span className="text-[15px] font-bold">{label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Data Actions */}
        <div className="px-2 py-3 border-t border-white/10">
          <button
            onClick={() => setShowDataMenu(!showDataMenu)}
            title={sidebarCollapsed ? (lang === 'zh' ? '数据' : 'Data') : undefined}
            className={`w-full flex items-center rounded-lg transition-colors text-left ${
              sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'
            } text-white/70 hover:bg-white/10 hover:text-white`}
          >
            <Database className="w-[20px] h-[20px] shrink-0" />
            {!sidebarCollapsed && (
              <span className="text-[15px] font-bold">{lang === 'zh' ? '数据' : 'Data'}</span>
            )}
          </button>
          {showDataMenu && !sidebarCollapsed && (
            <div className="mt-1 space-y-0.5 px-3">
              <button onClick={handleExport} className="w-full flex items-center gap-2 py-1.5 rounded text-[13px] hover:bg-white/10 hover:text-white transition-colors text-left text-white/60">
                <Download className="w-3.5 h-3.5" />
                {lang === 'zh' ? '导出备份' : 'Export'}
              </button>
              <label className="w-full flex items-center gap-2 py-1.5 rounded text-[13px] hover:bg-white/10 hover:text-white transition-colors cursor-pointer text-white/60">
                <Upload className="w-3.5 h-3.5" />
                {lang === 'zh' ? '导入备份' : 'Import'}
                <input type="file" accept=".db" className="hidden" onChange={handleImport} />
              </label>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        {/* Mobile header */}
        <div className="md:hidden sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center gap-3">
          <button onClick={() => setSidebarOpen(true)} className="p-1.5 -ml-1 rounded-lg hover:bg-slate-100">
            <Menu className="w-5 h-5 text-slate-700" />
          </button>
          <span className="font-bold text-slate-900">LabSpindle</span>
        </div>

        <div className="px-6 py-6 md:px-8 md:py-8 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
