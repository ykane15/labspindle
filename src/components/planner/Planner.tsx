import { useMemo, useState } from 'react';
import { useStore } from '@/stores';
import { BLOCK_TYPES, DAYS, DAYS_ZH, type TimeBlock } from '@/types';
import { currentWeekDates, fmtDateShort, blockHours, todayStr } from '@/lib/utils';
import { Plus, X, Trash2, Clock } from 'lucide-react';

export function Planner() {
  const blocks = useStore((s) => s.blocks);
  const addBlock = useStore((s) => s.addBlock);
  const updateBlock = useStore((s) => s.updateBlock);
  const deleteBlock = useStore((s) => s.deleteBlock);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TimeBlock | null>(null);
  const week = useMemo(() => currentWeekDates(), []);

  const totals = BLOCK_TYPES.map((t) => ({
    type: t.id,
    label: t.label,
    hours: blocks.filter((b) => b.type === t.id).reduce((s, b) => s + blockHours(b), 0),
    color: t.color,
  }));

  const renderDay = (i: number) => {
    const dayBlocks = blocks
      .filter((b) => b.day === i)
      .sort((a, b) => (a.start || '').localeCompare(b.start || ''));
    const isToday = week[i] === todayStr();
    const dayName = lang === 'zh' ? DAYS_ZH[i] : DAYS[i];

    return (
      <div
        key={i}
        className={`card card-hover p-3 min-h-[160px] flex flex-col ${
          isToday ? 'ring-1 ring-spindle-400 bg-spindle-50/30' : ''
        }`}
      >
        <div className="px-1 mb-3 flex items-center justify-between">
          <div>
            <p className={`text-xs font-bold uppercase tracking-wide ${isToday ? 'text-spindle-700' : 'text-ink-600'}`}>
              {dayName}{isToday && (lang === 'zh' ? ' — 今天' : ' — Today')}
            </p>
            <p className="text-xs text-ink-400">{fmtDateShort(week[i])}</p>
          </div>
          {isToday && <span className="w-2 h-2 rounded-full bg-spindle-500" />}
        </div>
        <div className="space-y-2 flex-1">
          {dayBlocks.length === 0 && (
            <p className="text-xs text-ink-300 italic mt-2">{lang === 'zh' ? '无安排' : 'No blocks'}</p>
          )}
          {dayBlocks.map((b) => {
            const bt = BLOCK_TYPES.find((x) => x.id === b.type);
            return (
              <button
                key={b.id}
                onClick={() => { setEditing(b); setShowForm(true); }}
                className="w-full text-left rounded-lg border p-2.5 text-sm shadow-sm hover:shadow transition-all duration-150 hover:-translate-y-0.5"
                style={{ borderColor: bt?.color || '#cbd5e1', backgroundColor: `${bt?.color || '#cbd5e1'}10` }}
              >
                <p className="font-medium leading-snug text-ink-900">{b.title}</p>
                <p className="opacity-70 mt-0.5 text-xs text-ink-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {b.start} — {b.end}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="fade-in">
      <div className="flex justify-end mb-4">
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" />
          {lang === 'zh' ? '新时段' : 'New Block'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2.5 mb-6">
        {totals.map((t) => (
          <span key={t.type} className="text-xs px-2.5 py-1.5 rounded-md border font-medium transition-transform duration-150 hover:-translate-y-0.5" style={{ borderColor: t.color, color: t.color, backgroundColor: `${t.color}15` }}>
            {t.label}: {t.hours.toFixed(1)}h
          </span>
        ))}
      </div>

      {/* 3x3-ish layout: Mon-Wed, Thu-Sat, Sun centered */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => renderDay(i))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[3, 4, 5].map((i) => renderDay(i))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="hidden md:block" />
          {renderDay(6)}
          <div className="hidden md:block" />
        </div>
      </div>

      {showForm && (
        <BlockForm
          initial={editing}
          onSave={(b) => {
            if (editing) updateBlock(editing.id, b);
            else addBlock(b as any);
            setShowForm(false);
            setEditing(null);
          }}
          onDelete={editing ? (id) => { deleteBlock(id); setShowForm(false); setEditing(null); } : undefined}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

function BlockForm({ initial, onSave, onDelete, onClose }: {
  initial: TimeBlock | null;
  onSave: (b: Partial<TimeBlock>) => void;
  onDelete?: (id: number) => void;
  onClose: () => void;
}) {
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [f, setF] = useState<TimeBlock>(
    initial || { id: 0, day: 0, start: '09:00', end: '12:00', title: '', type: 'deep', createdAt: '' }
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-[var(--radius-lg)] shadow-2xl w-full max-w-md p-6 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-ink-900">
            {initial ? (lang === 'zh' ? '编辑时段' : 'Edit Block') : (lang === 'zh' ? '新时段' : 'New Block')}
          </h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); if (f.title.trim()) { const { id, createdAt, ...rest } = f; onSave(rest); } }}>
          <label className="label">{lang === 'zh' ? '内容' : 'What'} *</label>
          <input autoFocus className="input mb-3" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={lang === 'zh' ? '例如：修改手稿' : 'e.g. Revise manuscript'} />

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="label">{lang === 'zh' ? '星期' : 'Day'}</label>
              <select className="select" value={f.day} onChange={(e) => setF({ ...f, day: Number(e.target.value) })}>
                {(lang === 'zh' ? DAYS_ZH : DAYS).map((d, i) => <option key={i} value={i}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '类型' : 'Type'}</label>
              <select className="select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as any })}>
                {BLOCK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-5">
            <div>
              <label className="label">{lang === 'zh' ? '开始' : 'Start'}</label>
              <input type="time" className="input" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '结束' : 'End'}</label>
              <input type="time" className="input" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
            </div>
          </div>

          <div className="flex justify-between">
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
