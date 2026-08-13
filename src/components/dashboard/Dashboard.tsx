import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/stores';
import { STAGES } from '@/types';
import { daysUntil, projectProgress, typeStyle, priorityStyle, countdownBadge, fmtDate, blockHours } from '@/lib/utils';
import { pickSaveFile, pickOpenFile } from '@/db/persistence';
import { LayoutDashboard, FolderKanban, CalendarDays, Clock, Sparkles } from 'lucide-react';

export function Dashboard() {
  const navigate = useNavigate();
  const projects = useStore((s) => s.projects);
  const meetings = useStore((s) => s.meetings);
  const blocks = useStore((s) => s.blocks);
  const goals = useStore((s) => s.goals);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;
  const [showDone, setShowDone] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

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

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold text-ink-900">
          {lang === 'zh' ? '仪表盘' : 'Dashboard'}
        </h2>
        <p className="text-sm text-ink-500 mt-1">
          {lang === 'zh' ? '您的研究概览' : 'Your research at a glance'}
        </p>
      </div>

      {/* Empty State */}
      {isEmpty && (
        <div className="card p-8 text-center mb-8">
          <Sparkles className="w-10 h-10 text-spindle-500 mx-auto mb-3" />

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-5 max-w-lg mx-auto text-left">
            <p className="text-sm text-amber-800 font-semibold mb-2">
              {lang === 'zh' ? '欢迎使用 LabSpindle — 您的数据存储在哪里？' : 'Welcome to LabSpindle — Where is my data stored?'}
            </p>
            <ul className="text-xs text-amber-700 space-y-1.5 list-disc list-inside">
              <li>{lang === 'zh' ? '推荐：保存为 .labspindle 文件到您的电脑（数据完全属于您）' : 'Recommended: Save as .labspindle file on your computer (your data belongs to you)'}</li>
              <li>{lang === 'zh' ? '备选：使用浏览器本地存储（清除浏览器数据会丢失）' : 'Alternative: Browser local storage (erased if browser data is cleared)'}</li>
              <li>{lang === 'zh' ? '随时导出：Settings → Data Management → Export' : 'Export anytime: Settings → Data Management → Export'}</li>
            </ul>
          </div>

          <div className="flex justify-center gap-3 flex-wrap">
            <button
              onClick={async () => {
                const ok = await pickSaveFile();
                if (ok) navigate('/projects');
              }}
              className="btn-primary"
            >
              {lang === 'zh' ? '创建新项目文件' : 'Create New Project File'}
            </button>
            <button
              onClick={async () => {
                const ok = await pickOpenFile();
                if (ok) window.location.reload();
              }}
              className="btn-secondary"
            >
              {lang === 'zh' ? '打开已有文件' : 'Open Existing File'}
            </button>
            <button onClick={() => navigate('/projects')} className="btn-ghost text-sm">
              {lang === 'zh' ? '暂不保存（浏览器存储）' : 'Start Without Saving'}
            </button>
          </div>
        </div>
      )}
      {/* Stats */}
      {!isEmpty && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-8">
          <StatCard
            label={lang === 'zh' ? '活跃项目' : 'Active Projects'}
            value={activeCount}
            sub={`${doneCount} ${lang === 'zh' ? '已完成' : 'completed'}`}
            icon={<FolderKanban className="w-4 h-4" />}
            onClick={() => navigate('/projects')}
          />
          <StatCard
            label={lang === 'zh' ? '下个截止' : 'Next Deadline'}
            value={nextDeadline ? `${daysUntil(nextDeadline.deadline)}d` : '-'}
            sub={nextDeadline ? nextDeadline.title : lang === 'zh' ? '无追踪' : 'none tracked'}
            icon={<CalendarDays className="w-4 h-4" />}
            onClick={() => navigate('/projects')}
          />
          <StatCard
            label={lang === 'zh' ? '待办事项' : 'Open Parts'}
            value={openParts}
            sub={lang === 'zh' ? '任务待完成' : 'tasks to complete'}
            icon={<LayoutDashboard className="w-4 h-4" />}
            onClick={() => navigate('/projects')}
          />
          <StatCard
            label={lang === 'zh' ? '深度工作' : 'Deep Work'}
            value={`${deepHours.toFixed(1)}h`}
            sub={lang === 'zh' ? '本周专注时间' : 'this week'}
            icon={<Clock className="w-4 h-4" />}
            onClick={() => navigate('/planner')}
          />
        </div>
      )}

      {/* Progress Chart + Detail */}
      {!isEmpty && chartProjects.length > 0 && (
        <div className="grid lg:grid-cols-5 gap-4 mb-8 items-start">
          <div className="lg:col-span-3 card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-ink-900">
                {lang === 'zh' ? '项目进度' : 'Project Progress'}
              </h3>
              <label className="flex items-center gap-2 text-xs text-ink-500 cursor-pointer">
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
                const t = typeStyle('');
                const isDone = p.stage === 'done';
                const isSel = selectedId === p.id;
                const stageLabel = STAGES.find((s) => s.id === p.stage)?.label || p.stage;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedId(isSel ? null : p.id)}
                    className={`w-full text-left rounded-lg px-3 py-2 transition-colors border ${
                      isSel ? 'bg-spindle-50 border-spindle-300' : 'border-transparent hover:bg-ink-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${isDone ? 'bg-ink-300' : t.bar || 'bg-spindle-500'}`} />
                      <span className={`text-sm truncate flex-1 ${isDone ? 'text-ink-400 line-through' : 'text-ink-900 font-medium'}`}>
                        {p.title}
                      </span>
                      <span className="text-xs text-ink-500 font-medium shrink-0">{p.progress}%</span>
                    </div>
                    <div className="h-2 bg-ink-100 rounded-full overflow-hidden ml-4">
                      <div
                        className={`h-full rounded-full transition-all ${isDone ? 'bg-ink-300' : 'bg-spindle-500'}`}
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-2 ml-4 mt-1">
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
              <div className="card p-5 border-spindle-200">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h3 className="font-semibold text-ink-900 leading-snug">{selected.title}</h3>
                  <button onClick={() => setSelectedId(null)} className="text-ink-300 hover:text-ink-500 shrink-0">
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
                  <div className="h-2 bg-ink-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-spindle-500" style={{ width: `${projectProgress(selected)}%` }} />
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
                <button onClick={() => navigate('/projects')} className="mt-4 text-sm text-spindle-700 hover:underline">
                  {lang === 'zh' ? '在项目中打开 →' : 'Open in Projects →'}
                </button>
              </div>
            ) : (
              <div className="card p-6 text-center border-dashed">
                <p className="text-sm text-ink-500 leading-relaxed">
                  {lang === 'zh' ? '点击任意项目进度条查看详细信息' : 'Click any project bar to see details'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upcoming 30 Days */}
      {!isEmpty && (
        <div className="card p-5">
          <h3 className="text-base font-semibold text-ink-900 mb-3">
            {lang === 'zh' ? '未来30天' : 'Next 30 Days'}
          </h3>
          {upcoming.length === 0 ? (
            <p className="text-sm text-ink-400">
              {lang === 'zh' ? '未来30天没有安排，休息一下吧。' : 'Nothing due in the next 30 days. Breathe.'}
            </p>
          ) : (
            <div className="space-y-2">
              {upcoming.map((x, i) => (
                <div key={i} className="flex items-center gap-3 text-sm py-1.5 border-b border-ink-100 last:border-0">
                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${countdownBadge(x.date).cls}`}>
                    {countdownBadge(x.date).text}
                  </span>
                  <span className="text-ink-900 flex-1 min-w-0 truncate">{x.label}</span>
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

function StatCard({ label, value, sub, icon, onClick }: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="card p-4 md:p-5 text-left hover:shadow-md hover:border-spindle-300 transition-all">
      <div className="flex items-center gap-2 text-ink-400 mb-2">
        {icon}
        <p className="text-xs uppercase tracking-wide font-medium">{label}</p>
      </div>
      <p className="text-2xl md:text-3xl font-bold text-ink-900">{value}</p>
      <p className="text-xs text-ink-400 mt-1 truncate">{sub}</p>
    </button>
  );
}
