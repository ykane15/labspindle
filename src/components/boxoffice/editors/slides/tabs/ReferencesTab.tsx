// =====================================================================
// BoxOffice Slides — References Tab
// =====================================================================

import { useState } from 'react';
import { useStore } from '@/stores';
import { BookOpen, Check, Plus, X } from 'lucide-react';

interface Props {
  lang: 'en' | 'zh';
  citations: number[];
  onGenerateReferences: (style: 'apa' | 'mla' | 'ieee' | 'nature') => void;
  onAddCitation: (id: number) => void;
  onRemoveCitation: (id: number) => void;
}

export function ReferencesTab({
  lang,
  citations,
  onGenerateReferences,
  onAddCitation,
  onRemoveCitation,
}: Props) {
  const literature = useStore((s) => s.literature);
  const [showPicker, setShowPicker] = useState(false);
  const [style, setStyle] = useState<'apa' | 'mla' | 'ieee' | 'nature'>('apa');

  const selected = literature.filter((l) => citations.includes(l.id));

  const t = {
    refs: lang === 'zh' ? '生成参考文献页' : 'Generate References Slide',
    style: lang === 'zh' ? '引用样式' : 'Citation Style',
    selected: lang === 'zh' ? '已选文献' : 'Selected Literature',
    add: lang === 'zh' ? '添加文献' : 'Add Literature',
    empty: lang === 'zh' ? '未选择文献' : 'No literature selected',
    count: lang === 'zh' ? '篇已选' : 'selected',
    library: lang === 'zh' ? '文献库' : 'Library',
  };

  return (
    <div className="flex items-start gap-4 px-3 py-2 bg-[var(--bg-page)]">
      <div className="flex flex-col gap-1">
        <p className="text-[10px] font-semibold text-ink-400 uppercase">{t.style}</p>
        <div className="flex gap-2 items-center">
          <select className="select text-xs py-1 px-2" value={style} onChange={(e) => setStyle(e.target.value as any)}>
            <option value="apa">APA</option>
            <option value="mla">MLA</option>
            <option value="ieee">IEEE</option>
            <option value="nature">Nature</option>
          </select>
          <button onClick={() => onGenerateReferences(style)} className="btn-secondary text-xs py-1.5 px-3">
            <BookOpen className="w-3.5 h-3.5" /> {t.refs}
          </button>
        </div>
        <div className="text-[10px] text-ink-400">
          {selected.length} {t.count}
        </div>
      </div>

      <div className="w-px h-14 bg-ink-200" />

      <div className="flex flex-col gap-1 min-w-[200px]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.selected}</span>
          <button onClick={() => setShowPicker((v) => !v)} className="text-[10px] text-[var(--primary)] hover:underline flex items-center gap-1">
            <Plus className="w-3 h-3" /> {t.add}
          </button>
        </div>
        {showPicker && (
          <div className="absolute z-20 mt-6 bg-[var(--bg-card)] border border-[var(--border-color)] rounded shadow-lg p-2 max-h-40 overflow-y-auto w-56">
            {literature.length === 0 ? (
              <div className="text-xs text-ink-400 py-1">{lang === 'zh' ? '文献库为空' : 'No literature'}</div>
            ) : (
              literature.map((l) => {
                const isSelected = citations.includes(l.id);
                return (
                  <button
                    key={l.id}
                    onClick={() => isSelected ? onRemoveCitation(l.id) : onAddCitation(l.id)}
                    className="w-full text-left text-xs px-2 py-1 rounded hover:bg-ink-100 flex items-center gap-2"
                  >
                    {isSelected ? <Check className="w-3 h-3 text-[var(--success)]" /> : <span className="w-3 h-3" />}
                    <span className="truncate">{l.title || l.doi || `ID ${l.id}`}</span>
                  </button>
                );
              })
            )}
          </div>
        )}
        <div className="text-xs text-ink-500 max-h-16 overflow-y-auto border border-[var(--border-color)] rounded p-1 bg-[var(--bg-card)]">
          {selected.length === 0 ? (
            <span className="text-ink-400 italic">{t.empty}</span>
          ) : (
            <ul className="space-y-0.5">
              {selected.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-1">
                  <span className="truncate">{l.title || l.doi || `ID ${l.id}`}</span>
                  <button onClick={() => onRemoveCitation(l.id)} className="text-ink-400 hover:text-red-500"><X className="w-3 h-3" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="w-px h-14 bg-ink-200" />

      <div className="flex flex-col gap-1">
        <p className="text-[10px] font-semibold text-ink-400 uppercase">{t.library}</p>
        <div className="text-xs text-ink-500">
          {literature.length} {lang === 'zh' ? '条记录' : 'items'}
        </div>
      </div>
    </div>
  );
}
