import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/stores';
import { STAGES } from '@/types';
import { daysUntil, projectProgress, priorityStyle, countdownBadge, fmtDate, blockHours } from '@/lib/utils';
import { pickSaveFile, pickOpenFile } from '@/db/persistence';
import {
  LayoutDashboard, FolderKanban, CalendarDays, Clock, Sparkles,
  Plus, FileText, Search, Sunrise, Coffee, Sun, Moon, Brain,
  LayoutGrid, FileDigit,
} from 'lucide-react';
import { getActiveAIProvider } from '@/lib/ai/storage';

function greeting(hour: number, lang: 'en' | 'zh') {
  if (hour < 6) return lang === 'zh' ? '夜深了' : 'Good night';
  if (hour < 12) return lang === 'zh' ? '早上好' : 'Good morning';
  if (hour < 18) return lang === 'zh' ? '下午好' : 'Good afternoon';
  return lang === 'zh' ? '晚上好' : 'Good evening';
}

function greetingIcon(hour: number) {
  if (hour < 6) return Moon;
  if (hour < 12) return Sunrise;
  if (hour < 18) return Sun;
  return Coffee;
}

export function Dashboard() {
  const navigate = useNavigate();
  const projects = useStore((s) => s.projects);
  const ensurePdfToolsTab = useStore((s) => s.ensurePdfToolsTab);
  const meetings = useStore((s) => s.meetings);
  const blocks = useStore((s) => s.blocks);
  const goals = useStore((s) => s.goals);
  const protocols = useStore((s) => s.protocols);
  const literature = useStore((s) => s.literature);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;
  const [showDone, setShowDone] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const hour = new Date().getHours();
  const GreetIcon = greetingIcon(hour);

  const activeCount = projects.filter((p) => p.stage !== 'done').length;
  const doneCount = projects.filter((p) => p.stage === 'done').length;
  const openParts = projects.flatMap((p) => p.parts.filter((x) => !x.done)).length;
  const deepHours = blocks
    .filter((b) => b.type === 'deep')
    .reduce((s, b) => s + blockHours(b), 0);

  const nextDeadline = useMemo(() => {
    return projects
      .filter((p) => p.deadline && (daysUntil(p.deadline) ?? -1) >= 0)
      .sort((a, b) => (daysUntil(a.deadline) ?? 0) - (daysUntil(b.deadline) ?? 0))[0];
  }, [projects]);

  const upcoming = useMemo(() => {
    const items = [
      ...projects
        .filter((p) => p.deadline)
        .map((p) => ({ label: p.title, kind: 'project' as const, date: p.deadline, id: p.id })),
      ...meetings
        .map((m) => ({ label: m.person, kind: 'meeting' as const, date: m.date, id: m.id })),
    ];
    return items
      .filter((x) => {
        const d = daysUntil(x.date);
        return d !== null && d >= 0 && d <= 30;
      })
      .sort((a, b) => (daysUntil(a.date) ?? 0) - (daysUntil(b.date) ?? 0));
  }, [projects, meetings]);

  const chartProjects = useMemo(() => {
    return projects
      .filter((p) => showDone || p.stage !== 'done')
      .map((p) => ({ ...p, progress: projectProgress(p) }))
      .sort((a, b) => b.progress - a.progress);
  }, [projects, showDone]);

  const selected = projects.find((p) => p.id === selectedId) ?? null;

  const isEmpty = projects.length === 0 && meetings.length === 0 && goals.length === 0;

  const dateStr = new Date().toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  });

  return (
    <div className="fade-in">
      {/* Hero band — jellykit-style aurora */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border-color)] mb-5 bg-[var(--bg-card)]">
        <div className="aurora aurora-anim w-72 h-72 -top-24 -left-16" style={{ background: 'var(--cat-violet)', opacity: 0.22 }} />
        <div className="aurora aurora-anim w-80 h-80 -top-28 right-24" style={{ background: 'var(--cat-cyan)', opacity: 0.16, animationDelay: '-3s' }} />
        <div className="aurora aurora-anim w-64 h-64 -bottom-28 -right-12" style={{ background: 'var(--cat-pink)', opacity: 0.15, animationDelay: '-6s' }} />
        <div className="relative px-6 py-7 md:px-8">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)] mb-2">
            <GreetIcon className="w-4 h-4" style={{ color: 'var(--cat-violet)' }} />
            {greeting(hour, lang)} · {dateStr}
          </div>
          <h2 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)] tracking-tight leading-tight mb-2">
            {isEmpty
              ? (lang === 'zh' ? '欢迎使用 LabSpindle' : 'Welcome to LabSpindle')
              : (lang === 'zh' ? '你的科研工作台' : 'Your research workbench')}
          </h2>
          {isEmpty ? (
            <p className="text-sm text-[var(--text-secondary)]">
              {lang === 'zh' ? '创建第一个项目即可开始。' : 'Create your first project to get started.'}
            </p>
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">
              <span className="font-bold" style={{ color: 'var(--cat-violet)' }}>{activeCount}</span>
              {lang === 'zh' ? ' 个项目 · ' : ' projects · '}
              <span className="font-bold" style={{ color: 'var(--cat-blue)' }}>{protocols.length}</span>
              {lang === 'zh' ? ' 篇文档 · ' : ' documents · '}
              <span className="font-bold" style={{ color: 'var(--cat-emerald)' }}>{literature.length}</span>
              {lang === 'zh' ? ' 篇文献 · ' : ' papers · '}
              <span className="font-bold" style={{ color: 'var(--cat-amber)' }}>{openParts}</span>
              {lang === 'zh' ? ' 项待办' : ' open tasks'}
            </p>
          )}
        </div>
      </div>

      {/* Quick actions — colorful tiles */}
      <div
        className="grid gap-3 mb-8"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}
      >
        <ActionTile
          cat="--cat-violet"
          icon={<Plus className="w-5 h-5" />}
          label={lang === 'zh' ? '新建项目' : 'New Project'}
          desc={lang === 'zh' ? '跟踪研究项目' : 'Track research work'}
          onClick={() => navigate('/projects')}
        />
        <ActionTile
          cat="--cat-blue"
          icon={<FileText className="w-5 h-5" />}
          label={lang === 'zh' ? '新建文档' : 'New Document'}
          desc={lang === 'zh' ? 'Word、表格、幻灯片' : 'Word, sheets, slides'}
          onClick={() => navigate('/protocols')}
        />
        <ActionTile
          cat="--cat-emerald"
          icon={<Search className="w-5 h-5" />}
          label={lang === 'zh' ? 'DOI 查询' : 'Lookup DOI'}
          desc={lang === 'zh' ? '导入文献元数据' : 'Import paper metadata'}
          onClick={() => navigate('/literature')}
        />
        {getActiveAIProvider() && (
          <ActionTile
            cat="--cat-pink"
            icon={<Brain className="w-5 h-5" />}
            label={lang === 'zh' ? '问 AI' : 'Ask AI'}
            desc={lang === 'zh' ? '总结、翻译、问答' : 'Summarize & ask'}
            onClick={() => navigate('/ai')}
          />
        )}
        <ActionTile
          cat="--cat-amber"
          icon={<LayoutGrid className="w-5 h-5" />}
          label="BoxOffice"
          desc={lang === 'zh' ? '文档与工具工作台' : 'Documents & tools workbench'}
          onClick={() => navigate('/protocols')}
        />
        <ActionTile
          cat="--cat-red"
          icon={<FileDigit className="w-5 h-5" />}
          label={lang === 'zh' ? 'PDF 工具' : 'PDF Tools'}
          desc={lang === 'zh' ? '合并、拆分、编辑' : 'Merge, split & edit'}
          onClick={() => { ensurePdfToolsTab(); navigate('/protocols'); }}
        />
      </div>

      {/* Empty State — slim single-row card */}
      {isEmpty && (
        <div className="card p-5 mb-8 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === 'zh' ? '从项目文件开始' : 'Start with a project file'}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {lang === 'zh'
                  ? '数据仅存储在本机，可随时在设置中备份。'
                  : 'Data stays on your Mac — back up anytime in Settings.'}
              </p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={async () => {
                const ok = await pickSaveFile();
                if (ok) navigate('/projects');
              }}
              className="btn-primary text-xs py-2"
            >
              {lang === 'zh' ? '新建文件' : 'Create File'}
            </button>
            <button
              onClick={async () => {
                const ok = await pickOpenFile();
                if (ok) window.location.reload();
              }}
              className="btn-secondary text-xs py-2"
            >
              {lang === 'zh' ? '打开文件' : 'Open File'}
            </button>
          </div>
        </div>
      )}

      {/* Stats */}
      {!isEmpty && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            label={lang === 'zh' ? '活跃项目' : 'Active Projects'}
            value={activeCount}
            sub={`${doneCount} ${lang === 'zh' ? '已完成' : 'completed'}`}
            icon={<FolderKanban className="w-5 h-5" />}
            cat="--cat-violet"
            onClick={() => navigate('/projects')}
          />
          <StatCard
            label={lang === 'zh' ? '下个截止' : 'Next Deadline'}
            value={nextDeadline ? `${daysUntil(nextDeadline.deadline)}d` : '—'}
            sub={nextDeadline ? nextDeadline.title : (lang === 'zh' ? '无' : 'none')}
            icon={<CalendarDays className="w-5 h-5" />}
            cat="--cat-rose"
            onClick={() => navigate('/projects')}
          />
          <StatCard
            label={lang === 'zh' ? '待办事项' : 'Open Tasks'}
            value={openParts}
            sub={lang === 'zh' ? '待完成' : 'to complete'}
            icon={<LayoutDashboard className="w-5 h-5" />}
            cat="--cat-amber"
            onClick={() => navigate('/projects')}
          />
          <StatCard
            label={lang === 'zh' ? '深度工作' : 'Deep Work'}
            value={`${deepHours.toFixed(1)}h`}
            sub={lang === 'zh' ? '本周专注时间' : 'this week'}
            icon={<Clock className="w-5 h-5" />}
            cat="--cat-emerald"
            onClick={() => navigate('/schedule')}
          />
        </div>
      )}

      {/* Progress Chart + Detail */}
      {!isEmpty && chartProjects.length > 0 && (
        <div className="grid lg:grid-cols-5 gap-5 mb-8 items-start">
          <div className="lg:col-span-3 card card-hover p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="jelly-section mb-0">
                <span className="jelly-num" style={{ color: 'var(--cat-violet)' }}>01</span>
                <h3 className="jelly-title">
                  {lang === 'zh' ? '项目进度' : 'Project Progress'}
                </h3>
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-500 cursor-pointer hover:text-ink-700 transition-colors">
                <input
                  type="checkbox"
                  checked={showDone}
                  onChange={(e) => setShowDone(e.target.checked)}
                  className="w-3.5 h-3.5 accent-spindle-600"
                />
                {lang === 'zh' ? '显示已完成' : 'Show completed'}
              </label>
            </div>
            <div className="space-y-3">
              {chartProjects.map((p) => {
                const isDone = p.stage === 'done';
                const isSel = selectedId === p.id;
                const stageLabel = STAGES.find((s) => s.id === p.stage)?.label || p.stage;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedId(isSel ? null : p.id)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition-all duration-200 border ${
                      isSel ? 'bg-spindle-50 border-spindle-300 shadow-sm' : 'border-transparent hover:bg-ink-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${isDone ? 'bg-ink-300' : 'bg-spindle-500'}`} />
                      <span className={`text-sm truncate flex-1 ${isDone ? 'text-ink-400 line-through' : 'text-ink-900 font-medium'}`}>
                        {p.title}
                      </span>
                      <span className="text-xs text-ink-500 font-medium shrink-0">{p.progress}%</span>
                    </div>
                    <div className="progress-bar progress-bar-animated ml-4">
                      <div
                        className={`progress-bar-fill ${isDone ? 'bg-ink-300' : ''}`}
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-2 ml-4 mt-1.5">
                      <span className="text-[10px] text-ink-400">{stageLabel}</span>
                      {p.deadline && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${countdownBadge(p.deadline).cls}`}>
                          {countdownBadge(p.deadline).text}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2">
            {selected ? (
              <div className="card card-hover p-5 border-spindle-200">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h3 className="font-semibold text-ink-900 leading-snug">{selected.title}</h3>
                  <button onClick={() => setSelectedId(null)} className="text-ink-300 hover:text-ink-500 shrink-0 transition-colors">
                    ×
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mb-3">
                  <span className={`badge ${priorityStyle(selected.priority)}`}>{selected.priority}</span>
                  <span className="badge bg-ink-100 text-ink-600 border border-ink-200">
                    {STAGES.find((s) => s.id === selected.stage)?.label}
                  </span>
                  {selected.deadline && (
                    <span className={`badge ${countdownBadge(selected.deadline).cls}`}>
                      {countdownBadge(selected.deadline).text}
                    </span>
                  )}
                </div>
                <div className="mb-3">
                  <div className="flex items-center justify-between text-xs text-ink-500 mb-1">
                    <span>{lang === 'zh' ? '总体进度' : 'Overall progress'}</span>
                    <span className="font-semibold text-ink-900">{projectProgress(selected)}%</span>
                  </div>
                  <div className="progress-bar progress-bar-animated">
                    <div className="progress-bar-fill" style={{ width: `${projectProgress(selected)}%` }} />
                  </div>
                </div>
                {selected.notes && <p className="text-sm text-ink-500 leading-relaxed mb-3">{selected.notes}</p>}
                {selected.parts.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-ink-500 uppercase tracking-wide mb-2">
                      {lang === 'zh' ? '组成部分' : 'Parts'}
                    </p>
                    <div className="space-y-1.5">
                      {selected.parts.map((x) => (
                        <label key={x.id} className="flex items-center gap-2.5 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={x.done}
                            readOnly
                            className="w-4 h-4 accent-spindle-600"
                          />
                          <span className="text-[11px] text-ink-400 w-24 shrink-0">{x.kind}</span>
                          <span className={x.done ? 'line-through text-ink-400' : 'text-ink-700'}>{x.text}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                <button onClick={() => navigate('/projects')} className="mt-4 text-sm font-medium text-spindle-700 hover:text-spindle-900 hover:underline transition-colors">
                  {lang === 'zh' ? '在项目中打开 →' : 'Open in Projects →'}
                </button>
              </div>
            ) : (
              <div className="card p-6 text-center border-dashed border-ink-200">
                <p className="text-sm text-ink-500 leading-relaxed">
                  {lang === 'zh' ? '点击项目查看详情' : 'Select a project for details'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upcoming 30 Days */}
      {!isEmpty && (
        <div className="card card-hover p-5">
          <div className="jelly-section mb-3">
            <span className="jelly-num" style={{ color: 'var(--cat-cyan)' }}>02</span>
            <h3 className="jelly-title">
              {lang === 'zh' ? '未来30天' : 'Next 30 Days'}
            </h3>
          </div>
          {upcoming.length === 0 ? (
            <div className="empty-state py-8 border-dashed">
              <p className="text-sm text-ink-400">
                {lang === 'zh' ? '30 天内无到期事项。' : 'Nothing due in the next 30 days.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {upcoming.map((x, i) => (
                <div key={i} className="flex items-center gap-3 text-sm py-2 px-3 rounded-lg hover:bg-ink-100 transition-colors border-b border-ink-100 last:border-0">
                  <span className={`text-xs px-2.5 py-0.5 rounded-md font-medium ${countdownBadge(x.date).cls}`}>
                    {countdownBadge(x.date).text}
                  </span>
                  <span className="text-ink-900 flex-1 min-w-0 truncate font-medium">{x.label}</span>
                  <span className="text-xs text-ink-400 shrink-0 hidden sm:inline">
                    {x.kind} — {fmtDate(x.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ActionTile({ cat, icon, label, desc, onClick }: {
  cat: string;
  icon: React.ReactNode;
  label: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="card card-hover p-4 text-left group">
      <span
        className="inline-flex items-center justify-center w-10 h-10 rounded-xl mb-2.5 transition-transform duration-200 group-hover:scale-110"
        style={{ backgroundColor: `var(${cat}-soft)`, color: `var(${cat})` }}
      >
        {icon}
      </span>
      <p className="text-sm font-semibold text-[var(--text-primary)]">{label}</p>
      <p className="text-xs text-[var(--text-muted)] mt-0.5">{desc}</p>
    </button>
  );
}

function StatCard({ label, value, sub, icon, cat, onClick }: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ReactNode;
  cat: string;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="stat-card group text-left">
      <div className="flex items-start justify-between mb-3">
        <div
          className="w-10 h-10 rounded-[var(--radius-md)] flex items-center justify-center transition-transform duration-200 group-hover:scale-105"
          style={{ backgroundColor: `var(${cat}-soft)`, color: `var(${cat})` }}
        >
          {icon}
        </div>
        <span className="text-xs uppercase tracking-wide font-semibold text-ink-400">{label}</span>
      </div>
      <p className="text-2xl md:text-3xl font-bold" style={{ color: `var(${cat})` }}>{value}</p>
      <p className="text-xs text-ink-400 mt-1 truncate">{sub}</p>
    </button>
  );
}
