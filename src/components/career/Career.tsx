import { useState } from 'react';
import { useStore } from '@/stores';
import type { Goal } from '@/types';
import { uid, fmtDateShort, daysUntil } from '@/lib/utils';
import { Plus, X, Trash2, Target, ClipboardList } from 'lucide-react';

export function Career() {
  const goals = useStore((s) => s.goals);
  const addGoal = useStore((s) => s.addGoal);
  const updateGoal = useStore((s) => s.updateGoal);
  const deleteGoal = useStore((s) => s.deleteGoal);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);

  const openNewGoal = () => { setEditing(null); setShowForm(true); };

  return (
    <div className="fade-in">
      <div className="flex justify-end mb-4">
        <button onClick={openNewGoal} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" />
          {lang === 'zh' ? '新目标' : 'New Goal'}
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Target className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
            {lang === 'zh' ? '还没有目标' : 'No goals yet'}
          </h3>
          <p className="text-sm mb-4 max-w-sm" style={{ color: 'var(--text-secondary)' }}>
            {lang === 'zh'
              ? '开始规划您的职业发展，设定第一个技能目标。'
              : 'Start planning your career growth by adding your first skill goal.'}
          </p>
          <button onClick={openNewGoal} className="btn-primary">
            <Plus className="w-4 h-4" />
            {lang === 'zh' ? '创建第一个目标' : 'Create first goal'}
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {goals.map((g) => {
            const doneCount = g.outputs.filter((o) => o.done).length;
            const totalCount = g.outputs.length;
            const d = daysUntil(g.target);
            return (
              <div
                key={g.id}
                onClick={() => { setEditing(g); setShowForm(true); }}
                className="card card-hover p-5 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className="font-semibold text-base" style={{ color: 'var(--text-primary)' }}>{g.skill}</h4>
                  {g.target && d !== null && (
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${d < 0 ? 'bg-red-100 text-red-700' : d <= 7 ? 'bg-amber-50 text-amber-700' : 'bg-ink-100 text-ink-600'}`}>
                      {d < 0 ? (lang === 'zh' ? '已过期' : 'Overdue') : `${d}d`}
                    </span>
                  )}
                </div>
                <p className="text-sm mb-3 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{g.why}</p>
                {totalCount > 0 && (
                  <div className="mb-2">
                    <div className="flex items-center justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                      <span>{lang === 'zh' ? '进度' : 'Progress'}</span>
                      <span>{doneCount}/{totalCount}</span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-bar-fill" style={{ width: `${totalCount > 0 ? (doneCount / totalCount) * 100 : 0}%` }} />
                    </div>
                  </div>
                )}
                {g.target && <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>{lang === 'zh' ? '目标日期' : 'Target'}: {fmtDateShort(g.target)}</p>}
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <GoalForm
          initial={editing}
          onSave={(g) => {
            if (editing) updateGoal(editing.id, g);
            else addGoal(g as any);
            setShowForm(false);
            setEditing(null);
          }}
          onDelete={editing ? (id) => { deleteGoal(id); setShowForm(false); setEditing(null); } : undefined}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

function GoalForm({ initial, onSave, onDelete, onClose }: {
  initial: Goal | null;
  onSave: (g: Partial<Goal>) => void;
  onDelete?: (id: number) => void;
  onClose: () => void;
}) {
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [f, setF] = useState<Goal>(
    initial || { id: 0, skill: '', why: '', start: '', target: '', outputs: [], createdAt: '' }
  );

  const addOutput = () => setF({ ...f, outputs: [...f.outputs, { id: uid(), text: '', done: false }] });
  const setOutput = (id: number, text: string) => setF({ ...f, outputs: f.outputs.map((x) => x.id === id ? { ...x, text } : x) });
  const toggleOutput = (id: number) => setF({ ...f, outputs: f.outputs.map((x) => x.id === id ? { ...x, done: !x.done } : x) });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative rounded-xl shadow-xl w-full max-w-lg p-6" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            {initial ? (lang === 'zh' ? '编辑目标' : 'Edit Goal') : (lang === 'zh' ? '新目标' : 'New Goal')}
          </h3>
          <button onClick={onClose} className="btn-ghost p-1" aria-label={lang === 'zh' ? '关闭' : 'Close'}><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); if (f.skill.trim()) { const { id, createdAt, ...rest } = f; onSave(rest); } }}>
          <label className="label">{lang === 'zh' ? '技能' : 'Skill'} *</label>
          <input autoFocus className="input mb-3" value={f.skill} onChange={(e) => setF({ ...f, skill: e.target.value })} placeholder={lang === 'zh' ? '例如：独立撰写资助申请' : 'e.g. Independent grant writing'} />

          <label className="label">{lang === 'zh' ? '原因' : 'Why'}</label>
          <textarea rows={2} className="textarea mb-3" value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} placeholder={lang === 'zh' ? '为什么这个技能对您的职业很重要？' : 'Why does this skill matter for your career?'} />

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="label">{lang === 'zh' ? '开始日期' : 'Start'}</label>
              <input type="date" className="input" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '目标日期' : 'Target'} *</label>
              <input type="date" className="input" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} />
            </div>
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="label mb-0">{lang === 'zh' ? '交付成果' : 'Deliverables'}</label>
              <button type="button" onClick={addOutput} className="btn-secondary py-1.5 px-2.5 text-xs">
                <Plus className="w-3.5 h-3.5" />
                {lang === 'zh' ? '添加' : 'Add'}
              </button>
            </div>
            {f.outputs.length === 0 ? (
              <div className="empty-state py-6">
                <div className="empty-state-icon w-10 h-10 mb-3">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'zh' ? '暂无交付成果。添加一个来跟踪进度。' : 'No deliverables yet. Add one to track progress.'}
                </p>
                <button type="button" onClick={addOutput} className="btn-primary mt-3">
                  <Plus className="w-4 h-4" />
                  {lang === 'zh' ? '添加交付成果' : 'Add deliverable'}
                </button>
              </div>
            ) : (
              f.outputs.map((x) => (
                <div key={x.id} className="flex gap-2 items-center mb-2">
                  <input type="checkbox" checked={x.done} onChange={() => toggleOutput(x.id)} className="w-4 h-4 shrink-0" style={{ accentColor: 'var(--primary)' }} />
                  <input className="input" value={x.text} onChange={(e) => setOutput(x.id, e.target.value)} />
                  <button type="button" onClick={() => setF({ ...f, outputs: f.outputs.filter((y) => y.id !== x.id) })} className="btn-ghost p-1 text-red-600 hover:text-red-700"><X className="w-4 h-4" /></button>
                </div>
              ))
            )}
          </div>

          <div className="flex justify-between pt-2">
            {initial && onDelete ? (
              <button type="button" onClick={() => onDelete(initial.id)} className="btn-danger"><Trash2 className="w-4 h-4" /></button>
            ) : <span />}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn-ghost">{lang === 'zh' ? '取消' : 'Cancel'}</button>
              <button type="submit" className="btn-primary">{initial ? (lang === 'zh' ? '保存' : 'Save') : (lang === 'zh' ? '添加' : 'Add')}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
