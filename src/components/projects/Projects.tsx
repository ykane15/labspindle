import { useState } from 'react';
import { useStore } from '@/stores';
import { STAGES, PART_KINDS, type Project } from '@/types';
import { uid, countdownBadge } from '@/lib/utils';
import { Plus, X, Trash2, Printer, FolderKanban, Target, Brain } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getActiveAIProvider } from '@/lib/ai/storage';

const STAGE_BG: Record<string, string> = {
  idea: 'bg-ink-50/60',
  prep: 'bg-sky-50/40',
  active: 'bg-emerald-50/40',
  review: 'bg-amber-50/40',
  revision: 'bg-orange-50/40',
  done: 'bg-ink-100/40',
};

const PRIORITY_DOT: Record<string, string> = {
  Low: 'bg-ink-300',
  Medium: 'bg-amber-400',
  High: 'bg-rose-400',
};

export function Projects() {
  const navigate = useNavigate();
  const projects = useStore((s) => s.projects);
  const addProject = useStore((s) => s.addProject);
  const updateProject = useStore((s) => s.updateProject);
  const deleteProject = useStore((s) => s.deleteProject);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  /** Attach a project to the AI chat (no auto prompt). */
  const askAIAboutProject = (p: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    const partsText = p.parts.map((x) => `- [${x.done ? 'x' : ' '}] ${(x as any).title || (x as any).text || ''}`).join('\n');
    navigate('/ai', {
      state: {
        attach: {
          title: p.title,
          meta: lang === 'zh'
            ? `项目：${p.title}（阶段：${p.stage}，优先级：${p.priority}${p.deadline ? `，截止：${p.deadline}` : ''}）`
            : `Project: ${p.title} (stage: ${p.stage}, priority: ${p.priority}${p.deadline ? `, deadline: ${p.deadline}` : ''})`,
          text: `${p.notes || ''}${partsText ? `\n\n${lang === 'zh' ? '子任务：' : 'Parts:'}\n${partsText}` : ''}`.trim(),
          usedPdf: true,
          kind: 'project',
        },
      },
    });
  };

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  const openForm = (project?: Project) => {
    setEditing(project || null);
    setShowForm(true);
  };

  const handleDrop = (e: React.DragEvent, stage: string) => {
    e.preventDefault();
    setDragOverStage(null);
    const pid = Number(e.dataTransfer.getData('text/plain'));
    const p = projects.find((x) => x.id === pid);
    if (!p || p.stage === stage) return;
    updateProject(p.id, { stage: stage as any });
  };

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h2 className="section-title">{lang === 'zh' ? '项目' : 'Projects'}</h2>
          <p className="section-subtitle">
            {lang === 'zh' ? '拖拽切换阶段，点击卡片查看详情' : 'Drag to change stage. Click card for details.'}
          </p>
        </div>
        <button onClick={() => openForm()} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" />
          {lang === 'zh' ? '新项目' : 'New'}
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="empty-state max-w-xl mx-auto">
          <div className="empty-state-icon">
            <Target className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-semibold text-ink-900 mb-2">
            {lang === 'zh' ? '还没有项目' : 'No projects yet'}
          </h3>
          <p className="text-sm text-ink-500 mb-5 max-w-sm mx-auto">
            {lang === 'zh'
              ? '创建第一个研究项目，开始追踪进度、截止日期和组成部分。'
              : 'Create your first research project to track progress, deadlines, and parts.'}
          </p>
          <button onClick={() => openForm()} className="btn-primary">
            <Plus className="w-4 h-4" />
            {lang === 'zh' ? '创建第一个项目' : 'Create first project'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px bg-[var(--border-color)] rounded-[var(--radius-lg)] overflow-hidden border border-[var(--border-color)]">
          {STAGES.map((st) => {
            const list = projects.filter((p) => p.stage === st.id);
            const isDragOver = dragOverStage === st.id;
            return (
              <div
                key={st.id}
                onDragOver={(e) => { e.preventDefault(); setDragOverStage(st.id); }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => handleDrop(e, st.id)}
                className={`${STAGE_BG[st.id]} min-h-[300px] flex flex-col transition-colors duration-200 ${isDragOver ? 'ring-2 ring-spindle-400 ring-inset' : ''}`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-color)]/60">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: st.color }} />
                    <span className="text-[13px] font-semibold text-ink-700">{st.label}</span>
                  </div>
                  <span className="text-[11px] font-medium text-ink-400 tabular-nums bg-ink-100/50 px-1.5 py-0.5 rounded">{list.length}</span>
                </div>

                {/* Cards */}
                <div className="flex-1 p-2.5 space-y-2">
                  {list.map((p) => {
                    const partsDone = p.parts.filter((x) => x.done).length;
                    const totalParts = p.parts.length;
                    const isHovered = hoveredId === p.id;
                    const badge = countdownBadge(p.deadline);
                    return (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', String(p.id));
                        }}
                        onMouseEnter={() => setHoveredId(p.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        onClick={() => openForm(p)}
                        className={`group relative px-3 py-2.5 rounded-[var(--radius-md)] cursor-pointer transition-all duration-200 border ${
                          isHovered
                            ? 'bg-[var(--bg-card)] shadow-md border-[var(--border-strong)] -translate-y-0.5'
                            : 'bg-[var(--bg-card)]/60 border-transparent hover:bg-[var(--bg-card)] hover:shadow-sm'
                        }`}
                      >
                        {/* Title */}
                        <div className="flex items-start justify-between gap-1">
                          <p className="text-[13px] font-medium text-ink-900 leading-snug flex-1">
                            {p.title}
                          </p>
                          {getActiveAIProvider() && (
                            <button
                              onClick={(e) => askAIAboutProject(p, e)}
                              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 -m-0.5 rounded hover:bg-[var(--bg-elevated)] text-ink-300 hover:text-spindle-600 shrink-0"
                              title={lang === 'zh' ? '就该项目向 AI 提问' : 'Ask AI about this project'}
                            >
                              <Brain className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Meta row */}
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${PRIORITY_DOT[p.priority] || 'bg-ink-300'}`} />
                          {p.deadline && badge.text && (
                            <span className={`text-[10px] font-medium ${badge.cls.replace('bg-', 'text-').replace('50', '600').replace('100', '600')}`}>
                              {badge.text}
                            </span>
                          )}
                          {totalParts > 0 && (
                            <span className="text-[10px] text-ink-400 ml-auto flex items-center gap-1">
                              <FolderKanban className="w-3 h-3" />
                              {partsDone}/{totalParts}
                            </span>
                          )}
                        </div>

                        {/* Hover-only detail */}
                        {isHovered && p.notes && (
                          <p className="text-[11px] text-ink-500 mt-2 line-clamp-2 leading-relaxed">
                            {p.notes}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  {list.length === 0 && (
                    <div className="text-center py-10">
                      <p className="text-[12px] text-ink-300 font-medium">
                        {lang === 'zh' ? '将项目拖到这里' : 'Drop projects here'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Project Form Modal */}
      {showForm && (
        <ProjectForm
          initial={editing}
          onSave={(p) => {
            if (editing) updateProject(editing.id, p);
            else addProject(p as any);
            setShowForm(false);
            setEditing(null);
          }}
          onDelete={editing ? (id) => { deleteProject(id); setShowForm(false); setEditing(null); } : undefined}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

function ProjectForm({
  initial,
  onSave,
  onDelete,
  onClose,
}: {
  initial: Project | null;
  onSave: (p: Partial<Project>) => void;
  onDelete?: (id: number) => void;
  onClose: () => void;
}) {
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [f, setF] = useState<Project>(
    initial || {
      id: 0, title: '', stage: 'idea', priority: 'Medium', start: '', deadline: '',
      notes: '', parts: [], tags: [], doi: '', collaborators: [],
      attachments: [], createdAt: '', updatedAt: '',
    }
  );

  const setPart = (id: number, k: 'kind' | 'text', v: string) => {
    setF({ ...f, parts: f.parts.map((x) => (x.id === id ? { ...x, [k]: v } : x)) });
  };
  const togglePartDone = (id: number) => {
    setF({ ...f, parts: f.parts.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) });
  };

  const handlePrint = () => {
    const stageLabel = STAGES.find(s => s.id === f.stage)?.label || f.stage;
    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>${f.title}</title>
<style>
body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 24px;line-height:1.7;color:var(--text-primary)}
h1{font-size:26px;border-bottom:2px solid var(--primary);padding-bottom:8px}
.meta{color:var(--text-muted);font-size:13px;margin-bottom:20px}
.parts{margin:16px 0;padding-left:20px}
.parts li{margin:6px 0;font-size:13px}
.notes{background:var(--bg-elevated);padding:16px;border-radius:8px;margin:16px 0;white-space:pre-wrap;font-size:13px;line-height:1.6}
.deadline{color:#b91c1c;font-weight:600}
@media print{body{margin:0}}
</style></head>
<body>
<h1>${f.title.replace(/</g,'&lt;')}</h1>
<div class="meta">${stageLabel} · ${f.priority} Priority${f.start?' · Start: '+f.start:''}${f.deadline?' · <span class="deadline">Deadline: '+f.deadline+'</span>':''}</div>
${f.notes?`<div class="notes">${f.notes.replace(/</g,'&lt;')}</div>`:''}
${f.parts.length?`<h3>Project Parts</h3><ul class="parts">${f.parts.map(p=>`<li>[${p.done?'✓':' '}] ${p.kind}: ${p.text}</li>`).join('')}</ul>`:''}
</body></html>`;
    const win = window.open('', '_blank');
    if (win) { win.document.write(html); win.document.close(); setTimeout(()=>win.print(), 300); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-[var(--radius-lg)] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-ink-900">
            {initial ? (lang === 'zh' ? '编辑项目' : 'Edit Project') : (lang === 'zh' ? '新建项目' : 'New Project')}
          </h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 p-1 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); if (f.title.trim()) { const { id, createdAt, updatedAt, ...rest } = f; onSave(rest); } }}>
          <label className="label">{lang === 'zh' ? '标题' : 'Title'} *</label>
          <input autoFocus className="input mb-3" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="label">{lang === 'zh' ? '阶段' : 'Stage'}</label>
              <select className="select" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as any })}>
                {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '优先级' : 'Priority'}</label>
              <select className="select" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as any })}>
                <option>Low</option><option>Medium</option><option>High</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="label">{lang === 'zh' ? '开始日期' : 'Start'}</label>
              <input type="date" className="input" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '截止日期' : 'Deadline'}</label>
              <input type="date" className="input" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
            </div>
          </div>

          <div className="flex items-center justify-between mb-2 mt-4">
            <label className="text-sm font-semibold text-ink-700">{lang === 'zh' ? '组成部分' : 'Parts'}</label>
            <button type="button" onClick={() => setF({ ...f, parts: [...f.parts, { id: uid(), kind: 'Experiment', text: '', done: false }] })} className="text-xs text-spindle-600 font-medium hover:underline">
              + {lang === 'zh' ? '添加' : 'Add'}
            </button>
          </div>
          <div className="space-y-2 mb-4">
            {f.parts.map((x) => (
              <div key={x.id} className="flex gap-2 items-center">
                <input type="checkbox" checked={x.done} onChange={() => togglePartDone(x.id)} className="w-4 h-4 accent-spindle-600 shrink-0" />
                <select className="select !w-32 shrink-0 text-xs" value={x.kind} onChange={(e) => setPart(x.id, 'kind', e.target.value)}>
                  {PART_KINDS.map((k) => <option key={k}>{k}</option>)}
                </select>
                <input className="input text-xs" value={x.text} onChange={(e) => setPart(x.id, 'text', e.target.value)} />
                <button type="button" onClick={() => setF({ ...f, parts: f.parts.filter((y) => y.id !== x.id) })} className="text-ink-300 hover:text-red-500 shrink-0 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between mb-2">
            <label className="label">{lang === 'zh' ? '备注' : 'Notes'}</label>
            {initial && (
              <button type="button" onClick={handlePrint} className="btn-secondary text-xs py-1.5 px-2.5">
                <Printer className="w-3.5 h-3.5" /> {lang === 'zh' ? '打印 / 导出' : 'Print / Export'}
              </button>
            )}
          </div>
          <textarea rows={6} className="textarea mb-5 text-sm leading-relaxed" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder={lang === 'zh' ? '项目笔记、想法、进展记录...' : 'Project notes, ideas, progress...'} />

          <div className="flex justify-between">
            {initial && onDelete ? (
              <button type="button" onClick={() => onDelete(initial.id)} className="btn-danger text-sm">
                <Trash2 className="w-4 h-4" />
                {lang === 'zh' ? '删除' : 'Delete'}
              </button>
            ) : <span />}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn-ghost text-sm">{lang === 'zh' ? '取消' : 'Cancel'}</button>
              <button type="submit" className="btn-primary text-sm">
                {initial ? (lang === 'zh' ? '保存' : 'Save') : (lang === 'zh' ? '添加' : 'Add')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
