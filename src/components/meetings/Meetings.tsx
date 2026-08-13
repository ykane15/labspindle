import { useState } from 'react';
import { useStore } from '@/stores';
import type { Meeting } from '@/types';
import { uid, fmtDateShort, countdownBadge } from '@/lib/utils';
import { Plus, X, Trash2 } from 'lucide-react';

export function Meetings() {
  const meetings = useStore((s) => s.meetings);
  const addMeeting = useStore((s) => s.addMeeting);
  const updateMeeting = useStore((s) => s.updateMeeting);
  const deleteMeeting = useStore((s) => s.deleteMeeting);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);

  const sorted = [...meetings].sort((a, b) => {
    const da = `${a.date}T${a.time || '00:00'}`;
    const db = `${b.date}T${b.time || '00:00'}`;
    return da.localeCompare(db);
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-ink-900">
            {lang === 'zh' ? '会议' : 'Meetings'}
          </h2>
          <p className="text-sm text-ink-500 mt-1">
            {lang === 'zh' ? '跟踪会议、议程和行动项' : 'Track meetings, agendas, and action items'}
          </p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" />
          {lang === 'zh' ? '新会议' : 'New Meeting'}
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-ink-500">{lang === 'zh' ? '暂无会议记录' : 'No meetings yet'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((m) => {
            const badge = countdownBadge(m.date);
            return (
              <div
                key={m.id}
                onClick={() => { setEditing(m); setShowForm(true); }}
                className="card p-4 hover:border-spindle-300 cursor-pointer transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-semibold text-ink-900">{m.person}</h4>
                      {badge.text && (
                        <span className={`badge text-[10px] ${badge.cls}`}>{badge.text}</span>
                      )}
                    </div>
                    <p className="text-xs text-ink-500">
                      {fmtDateShort(m.date)} {m.time && `· ${m.time}`}
                      {m.reminder !== 'none' && ` · ⏰ ${m.reminder}`}
                    </p>
                    {m.agenda.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {m.agenda.slice(0, 3).map((a, i) => (
                          <span key={i} className={`text-[11px] px-2 py-0.5 rounded ${a.done ? 'bg-ink-100 text-ink-400 line-through' : 'bg-spindle-50 text-spindle-700'}`}>
                            {a.text || `Item ${i + 1}`}
                          </span>
                        ))}
                        {m.agenda.length > 3 && (
                          <span className="text-[11px] text-ink-400">+{m.agenda.length - 3}</span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    {m.actions.filter((a) => !a.done).length > 0 && (
                      <span className="text-xs text-amber-600 font-medium">
                        {m.actions.filter((a) => !a.done).length} {lang === 'zh' ? '待办' : 'open'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <MeetingForm
          initial={editing}
          onSave={(m) => {
            if (editing) updateMeeting(editing.id, m);
            else addMeeting(m as any);
            setShowForm(false);
            setEditing(null);
          }}
          onDelete={editing ? (id) => { deleteMeeting(id); setShowForm(false); setEditing(null); } : undefined}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

function MeetingForm({ initial, onSave, onDelete, onClose }: {
  initial: Meeting | null;
  onSave: (m: Partial<Meeting>) => void;
  onDelete?: (id: number) => void;
  onClose: () => void;
}) {
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [f, setF] = useState<Meeting>(
    initial || {
      id: 0,
      person: '',
      date: '',
      time: '',
      reminder: 'none',
      reminderFired: null,
      agenda: [],
      notes: '',
      actions: [],
      createdAt: '',
    }
  );

  const addAgenda = () => setF({ ...f, agenda: [...f.agenda, { id: uid(), text: '', done: false }] });
  const addAction = () => setF({ ...f, actions: [...f.actions, { id: uid(), text: '', done: false }] });
  const setAgenda = (id: number, text: string) => setF({ ...f, agenda: f.agenda.map((x) => x.id === id ? { ...x, text } : x) });
  const setAction = (id: number, text: string) => setF({ ...f, actions: f.actions.map((x) => x.id === id ? { ...x, text } : x) });
  const toggleAgenda = (id: number) => setF({ ...f, agenda: f.agenda.map((x) => x.id === id ? { ...x, done: !x.done } : x) });
  const toggleAction = (id: number) => setF({ ...f, actions: f.actions.map((x) => x.id === id ? { ...x, done: !x.done } : x) });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-ink-900">
            {initial ? (lang === 'zh' ? '编辑会议' : 'Edit Meeting') : (lang === 'zh' ? '新建会议' : 'New Meeting')}
          </h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); if (f.person.trim()) { const { id, createdAt, ...rest } = f; onSave(rest); } }}>
          <label className="label">{lang === 'zh' ? '与会人' : 'Person'} *</label>
          <input autoFocus className="input mb-3" value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })} />

          <div className="grid grid-cols-3 gap-3 mb-3">
            <div>
              <label className="label">{lang === 'zh' ? '日期' : 'Date'}</label>
              <input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '时间' : 'Time'}</label>
              <input type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '提醒' : 'Reminder'}</label>
              <select className="select" value={f.reminder} onChange={(e) => setF({ ...f, reminder: e.target.value as any })}>
                <option value="none">{lang === 'zh' ? '无' : 'None'}</option>
                <option value="15m">15 {lang === 'zh' ? '分钟前' : 'min'}</option>
                <option value="1h">1 {lang === 'zh' ? '小时前' : 'hour'}</option>
                <option value="1d">1 {lang === 'zh' ? '天前' : 'day'}</option>
              </select>
            </div>
          </div>

          <div className="mb-3">
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-ink-700">{lang === 'zh' ? '议程' : 'Agenda'}</label>
              <button type="button" onClick={addAgenda} className="text-xs text-spindle-700 hover:underline">+ {lang === 'zh' ? '添加' : 'Add'}</button>
            </div>
            {f.agenda.map((x) => (
              <div key={x.id} className="flex gap-2 items-center mb-1">
                <input type="checkbox" checked={x.done} onChange={() => toggleAgenda(x.id)} className="w-4 h-4 accent-spindle-600 shrink-0" />
                <input className="input" value={x.text} onChange={(e) => setAgenda(x.id, e.target.value)} />
                <button type="button" onClick={() => setF({ ...f, agenda: f.agenda.filter((y) => y.id !== x.id) })} className="text-ink-300 hover:text-red-500"><X className="w-4 h-4" /></button>
              </div>
            ))}
          </div>

          <div className="mb-3">
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-ink-700">{lang === 'zh' ? '行动项' : 'Action Items'}</label>
              <button type="button" onClick={addAction} className="text-xs text-spindle-700 hover:underline">+ {lang === 'zh' ? '添加' : 'Add'}</button>
            </div>
            {f.actions.map((x) => (
              <div key={x.id} className="flex gap-2 items-center mb-1">
                <input type="checkbox" checked={x.done} onChange={() => toggleAction(x.id)} className="w-4 h-4 accent-spindle-600 shrink-0" />
                <input className="input" value={x.text} onChange={(e) => setAction(x.id, e.target.value)} />
                <button type="button" onClick={() => setF({ ...f, actions: f.actions.filter((y) => y.id !== x.id) })} className="text-ink-300 hover:text-red-500"><X className="w-4 h-4" /></button>
              </div>
            ))}
          </div>

          <label className="label">{lang === 'zh' ? '笔记' : 'Notes'}</label>
          <textarea rows={3} className="textarea mb-4" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />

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
